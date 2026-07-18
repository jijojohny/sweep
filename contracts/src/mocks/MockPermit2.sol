// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IAllowanceTransfer} from "../interfaces/IAllowanceTransfer.sol";

/// @dev Test Permit2: accepts any signature, then transferFrom via token approval to this contract.
contract MockPermit2 {
    using SafeERC20 for IERC20;

    /// @dev owner => token => spender => amount (uint160-ish, stored as uint256)
    mapping(address => mapping(address => mapping(address => uint256))) public allowance;

    function permit(
        address owner,
        IAllowanceTransfer.PermitBatch memory permitBatch,
        bytes calldata /* signature */
    ) external {
        address spender = permitBatch.spender;
        uint256 len = permitBatch.details.length;
        for (uint256 i = 0; i < len; ) {
            IAllowanceTransfer.PermitDetails memory d = permitBatch.details[i];
            allowance[owner][d.token][spender] = d.amount;
            unchecked {
                ++i;
            }
        }
    }

    function transferFrom(address from, address to, uint160 amount, address token) external {
        uint256 allowed = allowance[from][token][msg.sender];
        require(allowed >= amount, "MockPermit2: insufficient allowance");
        if (allowed != type(uint160).max) {
            allowance[from][token][msg.sender] = allowed - amount;
        }
        IERC20(token).safeTransferFrom(from, to, amount);
    }
}
