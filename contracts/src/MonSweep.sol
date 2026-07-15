// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title MonSweep — batch dust sweeper for Monad
/// @notice Pulls approved ERC-20 dust from the caller and forwards each balance to a sink.
///         One `sweep` tx can clear many tokens. Emits events and increments an on-chain counter.
contract MonSweep {
    using SafeERC20 for IERC20;

    /// @dev Default burn / dead address used when sink is not overridden at deploy.
    address public constant DEFAULT_SINK = 0x000000000000000000000000000000000000dEaD;

    /// @notice Destination for swept tokens (immutable).
    address public immutable sink;

    /// @notice Running count of successful token sweeps across all users.
    uint256 public totalTokensSwept;

    /// @notice Per-user successful sweep count.
    mapping(address => uint256) public sweptByUser;

    event TokenSwept(
        address indexed user,
        address indexed token,
        uint256 amount,
        address indexed sink
    );

    event BatchSwept(address indexed user, uint256 attempted, uint256 succeeded);

    error EmptyTokenList();
    error ZeroSink();

    constructor(address sink_) {
        address resolved = sink_ == address(0) ? DEFAULT_SINK : sink_;
        if (resolved == address(0)) revert ZeroSink();
        sink = resolved;
    }

    /// @notice Sweep the caller's full balance of each listed ERC-20 to `sink`.
    /// @dev Requires prior `approve(this, amount)` (or max) on each token.
    ///      Skips zero balances and isolates failures so one bad token cannot brick the batch.
    function sweep(address[] calldata tokens) external returns (uint256 succeeded) {
        uint256 len = tokens.length;
        if (len == 0) revert EmptyTokenList();

        address user = msg.sender;
        address to = sink;

        for (uint256 i = 0; i < len; ) {
            address token = tokens[i];
            if (token != address(0)) {
                bool ok = _trySweep(user, token, to);
                if (ok) {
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

    function _trySweep(address user, address token, address to) internal returns (bool) {
        try this._sweepOne(user, token, to) {
            return true;
        } catch {
            return false;
        }
    }

    /// @dev External so the try/catch above can catch reverts from weird ERC-20s.
    function _sweepOne(address user, address token, address to) external {
        if (msg.sender != address(this)) revert();

        IERC20 erc20 = IERC20(token);
        uint256 balance = erc20.balanceOf(user);
        if (balance == 0) revert();

        erc20.safeTransferFrom(user, to, balance);
        emit TokenSwept(user, token, balance, to);
    }
}
