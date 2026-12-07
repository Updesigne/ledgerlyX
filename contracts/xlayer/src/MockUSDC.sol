// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Testnet-only mock dollar token. Mint is unrestricted by design,
/// mirroring the NEAR mock-usdc demo contract. Never use with real value.
contract MockUSDC is ERC20 {
    event Minted(address indexed account, uint256 amount, address indexed minter);

    constructor() ERC20("Mock USD Coin", "mUSDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address account, uint256 amount) external returns (uint256) {
        require(amount > 0, "ERR_BAD_AMOUNT");
        _mint(account, amount);
        emit Minted(account, amount, msg.sender);
        return amount;
    }
}
