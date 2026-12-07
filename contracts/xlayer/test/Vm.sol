// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @dev Minimal Foundry cheatcode interface so the project does not need a
/// separate forge-std download.
interface Vm {
    function addr(uint256 privateKey) external pure returns (address);
    function assume(bool condition) external pure;
    function deal(address account, uint256 balance) external;
    function envAddress(string calldata key) external view returns (address);
    function envUint(string calldata key) external view returns (uint256);
    function expectRevert(bytes4 revertData) external;
    function expectRevert(bytes calldata revertReason) external;
    function expectRevert() external;
    function label(address account, string calldata name) external;
    function prank(address sender) external;
    function sign(uint256 privateKey, bytes32 digest) external pure returns (uint8 v, bytes32 r, bytes32 s);
    function startBroadcast(uint256 privateKey) external;
    function startPrank(address sender) external;
    function stopBroadcast() external;
    function stopPrank() external;
    function warp(uint256 timestamp) external;
}

address constant VM_ADDRESS = 0x7109709ECfa91a80626fF3989D68f67F5b1DD12D;
