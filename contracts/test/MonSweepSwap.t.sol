// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MonSweepSwap} from "../src/MonSweepSwap.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockUniswapV2Router} from "../src/mocks/MockUniswapV2Router.sol";

contract MonSweepSwapTest is Test {
    MonSweepSwap public sweeper;
    MockUniswapV2Router public router;
    MockERC20 public a;
    MockERC20 public b;
    address public user = makeAddr("user");
    address public recipient = makeAddr("recipient");
    address public sink = makeAddr("fallbackSink");

    function setUp() public {
        router = new MockUniswapV2Router();
        // Fund router with native for swap payouts
        vm.deal(address(router), 10 ether);

        sweeper = new MonSweepSwap(address(router), sink);
        a = new MockERC20("DustA", "DSTA");
        b = new MockERC20("DustB", "DSTB");

        a.mint(user, 100e18);
        b.mint(user, 50e18);

        vm.startPrank(user);
        a.approve(address(sweeper), type(uint256).max);
        b.approve(address(sweeper), type(uint256).max);
        vm.stopPrank();
    }

    function test_SweepSwapSucceeds() public {
        address[] memory tokens = new address[](2);
        tokens[0] = address(a);
        tokens[1] = address(b);
        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 0;
        amounts[1] = 0;

        uint256 recipBefore = recipient.balance;

        vm.prank(user);
        (uint256 swapped, uint256 fallenBack) =
            sweeper.sweepSwap(tokens, amounts, recipient, 0);

        assertEq(swapped, 2);
        assertEq(fallenBack, 0);
        assertEq(a.balanceOf(user), 0);
        assertEq(b.balanceOf(user), 0);
        assertEq(recipient.balance, recipBefore + 2 * router.SWAP_OUT());
        assertEq(sweeper.totalTokensSwept(), 2);
        assertEq(sweeper.sweptByUser(user), 2);
    }

    function test_FallbackWhenRouterReverts() public {
        router.setShouldRevert(true);

        address[] memory tokens = new address[](1);
        tokens[0] = address(a);
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 0;

        vm.prank(user);
        (uint256 swapped, uint256 fallenBack) =
            sweeper.sweepSwap(tokens, amounts, recipient, 0);

        assertEq(swapped, 0);
        assertEq(fallenBack, 1);
        assertEq(a.balanceOf(user), 0);
        assertEq(a.balanceOf(sink), 100e18);
        assertEq(recipient.balance, 0);
        assertEq(sweeper.totalTokensSwept(), 1);
    }

    function test_FallbackWhenRouterZero() public {
        MonSweepSwap noRouter = new MonSweepSwap(address(0), sink);

        vm.startPrank(user);
        a.approve(address(noRouter), type(uint256).max);
        vm.stopPrank();

        address[] memory tokens = new address[](1);
        tokens[0] = address(a);
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 40e18;

        vm.prank(user);
        (uint256 swapped, uint256 fallenBack) =
            noRouter.sweepSwap(tokens, amounts, recipient, 0);

        assertEq(swapped, 0);
        assertEq(fallenBack, 1);
        assertEq(a.balanceOf(user), 60e18);
        assertEq(a.balanceOf(sink), 40e18);
    }

    function test_PartialAmount() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(a);
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 25e18;

        vm.prank(user);
        (uint256 swapped,) = sweeper.sweepSwap(tokens, amounts, recipient, 0);

        assertEq(swapped, 1);
        assertEq(a.balanceOf(user), 75e18);
        assertEq(recipient.balance, router.SWAP_OUT());
    }

    function test_BadTokenDoesNotBrickBatch() public {
        // First token succeeds; second has no approval → pull fails → skipped
        MockERC20 unapproved = new MockERC20("Nope", "NOPE");
        unapproved.mint(user, 1e18);

        address[] memory tokens = new address[](2);
        tokens[0] = address(a);
        tokens[1] = address(unapproved);
        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 0;
        amounts[1] = 0;

        vm.prank(user);
        (uint256 swapped, uint256 fallenBack) =
            sweeper.sweepSwap(tokens, amounts, recipient, 0);

        assertEq(swapped, 1);
        assertEq(fallenBack, 0);
        assertEq(a.balanceOf(user), 0);
        assertEq(unapproved.balanceOf(user), 1e18);
        assertEq(sweeper.totalTokensSwept(), 1);
    }

    function test_RevertEmptyList() public {
        address[] memory tokens = new address[](0);
        uint256[] memory amounts = new uint256[](0);
        vm.prank(user);
        vm.expectRevert(MonSweepSwap.EmptyTokenList.selector);
        sweeper.sweepSwap(tokens, amounts, recipient, 0);
    }

    function test_RescueToken() public {
        a.mint(address(sweeper), 7e18);
        address to = makeAddr("rescue");
        sweeper.rescueToken(address(a), to, 7e18);
        assertEq(a.balanceOf(to), 7e18);
    }

    function test_RescueOnlyOwner() public {
        a.mint(address(sweeper), 1e18);
        vm.prank(user);
        vm.expectRevert(MonSweepSwap.NotOwner.selector);
        sweeper.rescueToken(address(a), user, 1e18);
    }
}
