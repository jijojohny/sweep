// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IAllowanceTransfer} from "./interfaces/IAllowanceTransfer.sol";

/// @title MonSweepPermit2 — batch dust sweeper via Uniswap Permit2
/// @notice Uses Permit2 to pull tokens and forward them to a sink without per-token approvals to this contract.
contract MonSweepPermit2 {
    using SafeERC20 for IERC20;

    IAllowanceTransfer public immutable PERMIT2;
    address public immutable sink;
    address public immutable owner;

    uint256 public totalTokensSwept;
    mapping(address => uint256) public sweptByUser;

    event TokenSwept(
        address indexed user,
        address indexed token,
        uint256 amount,
        address indexed sink
    );
    event BatchSwept(address indexed user, uint256 attempted, uint256 succeeded);
    event Rescued(address indexed token, address indexed to, uint256 amount);

    error EmptyTokenList();
    error LengthMismatch();
    error ZeroSink();
    error ZeroPermit2();
    error NotOwner();
    error ZeroAddress();

    constructor(address permit2_, address sink_) {
        if (permit2_ == address(0)) revert ZeroPermit2();
        if (sink_ == address(0)) revert ZeroSink();
        PERMIT2 = IAllowanceTransfer(permit2_);
        sink = sink_;
        owner = msg.sender;
    }

    /// @notice Permit then sweep via Permit2.transferFrom. `amounts[i] == 0` skips that token.
    function sweepWithPermit2(
        IAllowanceTransfer.PermitBatch calldata permitBatch,
        bytes calldata signature,
        address[] calldata tokens,
        uint256[] calldata amounts,
        address to
    ) external returns (uint256 succeeded) {
        if (tokens.length == 0) revert EmptyTokenList();
        if (tokens.length != amounts.length) revert LengthMismatch();

        address dest = to == address(0) ? sink : to;
        if (dest == address(0)) revert ZeroSink();

        PERMIT2.permit(msg.sender, permitBatch, signature);
        return _sweepViaPermit2(msg.sender, tokens, amounts, dest);
    }

    /// @notice Sweep using existing Permit2 allowance (no new permit). `amounts[i] == 0` skips.
    function sweepTo(address[] calldata tokens, uint256[] calldata amounts, address to)
        external
        returns (uint256 succeeded)
    {
        if (tokens.length == 0) revert EmptyTokenList();
        if (tokens.length != amounts.length) revert LengthMismatch();

        address dest = to == address(0) ? sink : to;
        if (dest == address(0)) revert ZeroSink();

        return _sweepViaPermit2(msg.sender, tokens, amounts, dest);
    }

    /// @notice Rescue tokens accidentally sent to this contract (owner only).
    function rescueToken(address token, address to, uint256 amount) external {
        if (msg.sender != owner) revert NotOwner();
        if (to == address(0)) revert ZeroAddress();
        IERC20(token).safeTransfer(to, amount);
        emit Rescued(token, to, amount);
    }

    function _sweepViaPermit2(
        address user,
        address[] calldata tokens,
        uint256[] calldata amounts,
        address dest
    ) internal returns (uint256 succeeded) {
        uint256 len = tokens.length;
        for (uint256 i = 0; i < len; ) {
            address token = tokens[i];
            uint256 amount = amounts[i];
            if (token != address(0) && amount != 0) {
                if (_tryTransfer(user, token, amount, dest)) {
                    unchecked {
                        ++succeeded;
                        ++totalTokensSwept;
                        ++sweptByUser[user];
                    }
                }
            }
            unchecked {
                ++i;
            }
        }
        emit BatchSwept(user, len, succeeded);
    }

    function _tryTransfer(address user, address token, uint256 amount, address dest)
        internal
        returns (bool)
    {
        try this._transferOne(user, token, amount, dest) {
            return true;
        } catch {
            return false;
        }
    }

    /// @dev External for try/catch.
    function _transferOne(address user, address token, uint256 amount, address dest) external {
        if (msg.sender != address(this)) revert();
        if (amount > type(uint160).max) revert();

        PERMIT2.transferFrom(user, dest, uint160(amount), token);
        emit TokenSwept(user, token, amount, dest);
    }
}
