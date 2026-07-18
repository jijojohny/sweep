// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {MockERC20} from "./MockERC20.sol";

/// @dev Test router: pulls tokens, sends a fixed 0.001 ether of native to `to`.
contract MockUniswapV2Router {
    using SafeERC20 for IERC20;

    MockERC20 public immutable weth;
    bool public shouldRevert;

    uint256 public constant SWAP_OUT = 0.001 ether;

    constructor() {
        weth = new MockERC20("Wrapped MON", "WMON");
    }

    receive() external payable {}

    function WETH() external view returns (address) {
        return address(weth);
    }

    function setShouldRevert(bool v) external {
        shouldRevert = v;
    }

    function swapExactTokensForETHSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 /* amountOutMin */,
        address[] calldata path,
        address to,
        uint256 /* deadline */
    ) external {
        if (shouldRevert) revert("MockRouter: revert");
        require(path.length >= 2, "MockRouter: bad path");
        require(amountIn > 0, "MockRouter: zero in");

        IERC20(path[0]).safeTransferFrom(msg.sender, address(this), amountIn);

        (bool ok,) = to.call{value: SWAP_OUT}("");
        require(ok, "MockRouter: ETH send failed");
    }
}
