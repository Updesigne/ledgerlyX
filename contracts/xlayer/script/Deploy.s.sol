// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {LedgerlyCore} from "../src/LedgerlyCore.sol";
import {MockUSDC} from "../src/MockUSDC.sol";
import {Vm, VM_ADDRESS} from "../test/Vm.sol";

/// @notice Deploy both testnet contracts in one broadcast:
///   forge script script/Deploy.s.sol --rpc-url https://testrpc.xlayer.tech/terigon --chain-id 1952 --broadcast
contract Deploy {
    Vm constant vm = Vm(VM_ADDRESS);

    event Deployed(address token, address core, address operator, address oracle, address verifier);

    function run() external {
        uint256 privateKey = vm.envUint("PRIVATE_KEY");
        address operator = vm.envAddress("OPERATOR");
        address oracle = vm.envAddress("ORACLE");
        address verifier = vm.envAddress("VERIFIER");

        vm.startBroadcast(privateKey);
        MockUSDC token = new MockUSDC();
        LedgerlyCore core = new LedgerlyCore(operator, oracle, verifier, address(token));
        vm.stopBroadcast();

        emit Deployed(address(token), address(core), operator, oracle, verifier);
    }
}
