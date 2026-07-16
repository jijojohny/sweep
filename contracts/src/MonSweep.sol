// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title MonSweep — batch dust sweeper for Monad
/// @notice Pulls approved ERC-20 dust from the caller and forwards each balance to a sink.
///         One `sweep` / `sweepTo` / `sweepAmounts` tx can clear many tokens.
contract MonSweep {
    using SafeERC20 for IERC20;

    address public constant DEFAULT_SINK = 0x000000000000000000000000000000000000dEaD;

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
    error ZeroSink();
    error LengthMismatch();
    error NotOwner();
    error ZeroAddress();

    constructor(address sink_) {
        address resolved = sink_ == address(0) ? DEFAULT_SINK : sink_;
        if (resolved == address(0)) revert ZeroSink();
        sink = resolved;
        owner = msg.sender;
    }

    function sweep(address[] calldata tokens) external returns (uint256 succeeded) {
        return _sweepFull(msg.sender, tokens, sink);
    }

    function sweepTo(address[] calldata tokens, address to)
        external
        returns (uint256 succeeded)
    {
        address dest = to == address(0) ? sink : to;
        if (dest == address(0)) revert ZeroSink();
        return _sweepFull(msg.sender, tokens, dest);
    }

    /// @notice Sweep exact amounts (0 = full balance for that token). Lengths must match.
    function sweepAmounts(address[] calldata tokens, uint256[] calldata amounts, address to)
        external
        returns (uint256 succeeded)
    {
        if (tokens.length != amounts.length) revert LengthMismatch();
        address dest = to == address(0) ? sink : to;
        if (dest == address(0)) revert ZeroSink();
        return _sweepAmounts(msg.sender, tokens, amounts, dest);
    }

    /// @notice Rescue tokens accidentally sent to this contract (owner only).
    function rescueToken(address token, address to, uint256 amount) external {
        if (msg.sender != owner) revert NotOwner();
        if (to == address(0)) revert ZeroAddress();
        IERC20(token).safeTransfer(to, amount);
        emit Rescued(token, to, amount);
    }

    function _sweepFull(address user, address[] calldata tokens, address to)
        internal
        returns (uint256 succeeded)
    {
        uint256 len = tokens.length;
        if (len == 0) revert EmptyTokenList();

        for (uint256 i = 0; i < len; ) {
            address token = tokens[i];
            if (token != address(0)) {
                if (_trySweep(user, token, to, 0)) {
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

    function _sweepAmounts(
        address user,
        address[] calldata tokens,
        uint256[] calldata amounts,
        address to
    ) internal returns (uint256 succeeded) {
        uint256 len = tokens.length;
        if (len == 0) revert EmptyTokenList();

        for (uint256 i = 0; i < len; ) {
            address token = tokens[i];
            if (token != address(0)) {
                if (_trySweep(user, token, to, amounts[i])) {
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

    function _trySweep(address user, address token, address to, uint256 amount)
        internal
        returns (bool)
    {
        try this._sweepOne(user, token, to, amount) {
            return true;
        } catch {
            return false;
        }
    }

    /// @dev External for try/catch. `amount == 0` means full balance.
    function _sweepOne(address user, address token, address to, uint256 amount) external {
        if (msg.sender != address(this)) revert();

        IERC20 erc20 = IERC20(token);
        uint256 balance = erc20.balanceOf(user);
        if (balance == 0) revert();

        uint256 pull = amount == 0 || amount > balance ? balance : amount;
        erc20.safeTransferFrom(user, to, pull);
        emit TokenSwept(user, token, pull, to);
    }
}
