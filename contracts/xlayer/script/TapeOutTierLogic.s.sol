// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Vm, VM_ADDRESS} from "../test/Vm.sol";
import {TapeOutTierLogicNetlist} from "../scripts/tapeout/TapeOutTierLogicNetlist.sol";

interface ITapeOutProcessor {
    function TAPEOUT_FEE() external view returns (uint256);

    function transistors() external view returns (address);

    function circuitInfo(uint256 id) external view returns (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount);

    function netlist(uint256 id) external view returns (bytes memory);

    function eval(uint256 id, bytes calldata inputs) external view returns (bytes memory);

    function tapeout(bytes calldata netlist, uint32 nIn, uint32 nOut) external payable returns (uint256 id);
}

interface ITransistors {
    function balanceOf(address account, uint256 id) external view returns (uint256);

    function mintPrice() external view returns (uint256);

    function protocolFee() external view returns (uint256);

    function mint(uint256 id, uint256 amount) external payable;
}

/// @notice Tape out the 30-NAND Ledgerly TierLogic circuit on X Layer mainnet.
///
/// The processor is configured with TAPE_OUT_PROCESSOR. If the sender does not
/// already hold enough NAND transistors (token id 0), the script mints only the
/// shortfall in the same broadcast.
///
/// Dry run (no transaction is sent):
///   forge script script/TapeOutTierLogic.s.sol \
///     --rpc-url https://rpc.xlayer.tech --sender <funded-address>
///
/// Broadcast:
///   forge script script/TapeOutTierLogic.s.sol \
///     --rpc-url https://rpc.xlayer.tech --chain-id 196 --broadcast
///
/// PRIVATE_KEY in contracts/xlayer/.env is only read by the script and is never
/// printed. The script reverts before broadcasting if OKB is insufficient.
contract TapeOutTierLogic {
    Vm constant vm = Vm(VM_ADDRESS);
    uint256 constant NAND_TOKEN_ID = 0;

    event TapedOut(
        address indexed processor,
        uint256 circuitId,
        uint256 tapeOutFee,
        uint256 mintedTransistors,
        uint256 mintCost,
        uint32 gateCount,
        bytes32 netlistSha256
    );

    function run() external {
        require(block.chainid == 196, "TapeOutTierLogic: X Layer mainnet only");

        address processorAddress = vm.envAddress("TAPE_OUT_PROCESSOR");
        uint256 privateKey = vm.envUint("PRIVATE_KEY");
        address sender = vm.addr(privateKey);
        ITapeOutProcessor processor = ITapeOutProcessor(processorAddress);

        require(
            sha256(TapeOutTierLogicNetlist.NETLIST) == TapeOutTierLogicNetlist.NETLIST_SHA256,
            "TapeOutTierLogic: generated netlist hash mismatch"
        );

        uint256 tapeOutFee = processor.TAPEOUT_FEE();
        ITransistors transistors = ITransistors(processor.transistors());

        uint256 needed = TapeOutTierLogicNetlist.GATE_COUNT;
        uint256 held = transistors.balanceOf(sender, NAND_TOKEN_ID);
        uint256 mintAmount = held >= needed ? 0 : needed - held;
        uint256 mintCost = mintAmount == 0 ? 0 : mintAmount * transistors.mintPrice() + transistors.protocolFee();
        uint256 totalCost = tapeOutFee + mintCost;

        require(tapeOutFee > 0, "TapeOutTierLogic: invalid tape-out fee");
        require(sender.balance >= totalCost, "TapeOutTierLogic: sender lacks OKB for fee + transistor mint");

        vm.startBroadcast(privateKey);
        if (mintAmount > 0) {
            transistors.mint{value: mintCost}(NAND_TOKEN_ID, mintAmount);
        }
        uint256 circuitId = processor.tapeout{value: tapeOutFee}(
            TapeOutTierLogicNetlist.NETLIST, TapeOutTierLogicNetlist.N_IN, TapeOutTierLogicNetlist.N_OUT
        );
        vm.stopBroadcast();

        _verify(processor, circuitId);

        emit TapedOut(
            processorAddress,
            circuitId,
            tapeOutFee,
            mintAmount,
            mintCost,
            TapeOutTierLogicNetlist.GATE_COUNT,
            TapeOutTierLogicNetlist.NETLIST_SHA256
        );
    }

    function _verify(ITapeOutProcessor processor, uint256 circuitId) internal view {
        (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount) = processor.circuitInfo(circuitId);
        require(
            nIn == TapeOutTierLogicNetlist.N_IN && nOut == TapeOutTierLogicNetlist.N_OUT && nState == 0,
            "TapeOutTierLogic: unexpected circuit shape"
        );
        require(gateCount == TapeOutTierLogicNetlist.GATE_COUNT, "TapeOutTierLogic: unexpected gate count");
        require(
            keccak256(processor.netlist(circuitId)) == keccak256(TapeOutTierLogicNetlist.NETLIST),
            "TapeOutTierLogic: stored netlist mismatch"
        );

        for (uint256 pins = 0; pins < 64; pins++) {
            bytes memory outputs = processor.eval(circuitId, abi.encodePacked(bytes1(uint8(pins))));
            require(outputs.length == 1, "TapeOutTierLogic: short eval output");
            require(
                uint8(outputs[0]) == uint8(TapeOutTierLogicNetlist.EXPECTED[pins]),
                "TapeOutTierLogic: eval truth table mismatch"
            );
        }
    }
}
