// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IUniswapV2Router02} from "./interfaces/IUniswapV2Router02.sol";

/// @title MonSweepSwap — batch dust sweeper that swaps tokens to native via UniswapV2-style router
/// @notice Pulls approved tokens, attempts swap to native for `recipient`; on failure (or no router)
///         forwards tokens to `fallbackSink`.
contract MonSweepSwap {
    using SafeERC20 for IERC20;

    address public immutable router;
    address public immutable fallbackSink;
    address public immutable owner;

    uint256 public totalTokensSwept;
    mapping(address => uint256) public sweptByUser;

    event TokenSwapped(
        address indexed user,
        address indexed token,
        uint256 amountIn,
        address indexed recipient
    );
    event TokenFallenBack(
        address indexed user,
        address indexed token,
        uint256 amount,
        address indexed sink
    );
    event BatchSwapDone(address indexed user, uint256 attempted, uint256 swapped, uint256 fallenBack);
    event Rescued(address indexed token, address indexed to, uint256 amount);

    error EmptyTokenList();
    error LengthMismatch();
    error ZeroSink();
    error ZeroRecipient();
    error NotOwner();
    error ZeroAddress();

    constructor(address router_, address fallbackSink_) {
        if (fallbackSink_ == address(0)) revert ZeroSink();
        router = router_;
        fallbackSink = fallbackSink_;
        owner = msg.sender;
    }

    receive() external payable {}

    /// @notice Batch pull + swap. `amounts[i] == 0` means full balance.
    function sweepSwap(
        address[] calldata tokens,
        uint256[] calldata amounts,
        address recipient,
        uint256 amountOutMinPerToken
    ) external returns (uint256 swapped, uint256 fallenBack) {
        if (tokens.length == 0) revert EmptyTokenList();
        if (tokens.length != amounts.length) revert LengthMismatch();
        if (recipient == address(0)) revert ZeroRecipient();

        uint256 len = tokens.length;
        for (uint256 i = 0; i < len; ) {
            address token = tokens[i];
            if (token != address(0)) {
                (bool ok, bool didSwap) =
                    _tryOne(msg.sender, token, amounts[i], recipient, amountOutMinPerToken);
                if (ok) {
                    unchecked {
                        ++totalTokensSwept;
                        ++sweptByUser[msg.sender];
                        if (didSwap) ++swapped;
                        else ++fallenBack;
                    }
                }
            }
            unchecked {
                ++i;
            }
        }

        emit BatchSwapDone(msg.sender, len, swapped, fallenBack);
    }

    /// @notice Rescue tokens accidentally sent to this contract (owner only).
    function rescueToken(address token, address to, uint256 amount) external {
        if (msg.sender != owner) revert NotOwner();
        if (to == address(0)) revert ZeroAddress();
        IERC20(token).safeTransfer(to, amount);
        emit Rescued(token, to, amount);
    }

    function _tryOne(
        address user,
        address token,
        uint256 amount,
        address recipient,
        uint256 amountOutMin
    ) internal returns (bool ok, bool didSwap) {
        try this._processOne(user, token, amount, recipient, amountOutMin) returns (bool swapped) {
            return (true, swapped);
        } catch {
            return (false, false);
        }
    }

    /// @dev External for try/catch. Returns true if swapped, false if fallen back.
    function _processOne(
        address user,
        address token,
        uint256 amount,
        address recipient,
        uint256 amountOutMin
    ) external returns (bool swapped) {
        if (msg.sender != address(this)) revert();

        IERC20 erc20 = IERC20(token);
        uint256 balance = erc20.balanceOf(user);
        if (balance == 0) revert();

        uint256 pull = amount == 0 || amount > balance ? balance : amount;
        erc20.safeTransferFrom(user, address(this), pull);

        if (router == address(0) || !_swap(token, pull, recipient, amountOutMin)) {
            erc20.safeTransfer(fallbackSink, pull);
            emit TokenFallenBack(user, token, pull, fallbackSink);
            return false;
        }

        emit TokenSwapped(user, token, pull, recipient);
        return true;
    }

    function _swap(address token, uint256 amountIn, address recipient, uint256 amountOutMin)
        internal
        returns (bool)
    {
        IUniswapV2Router02 r = IUniswapV2Router02(router);
        address weth;
        try r.WETH() returns (address w) {
            weth = w;
        } catch {
            return false;
        }
        if (weth == address(0)) return false;

        IERC20(token).forceApprove(router, amountIn);

        address[] memory path = new address[](2);
        path[0] = token;
        path[1] = weth;

        try r.swapExactTokensForETHSupportingFeeOnTransferTokens(
            amountIn, amountOutMin, path, recipient, block.timestamp
        ) {
            IERC20(token).forceApprove(router, 0);
            return true;
        } catch {
            IERC20(token).forceApprove(router, 0);
            return false;
        }
    }
}
