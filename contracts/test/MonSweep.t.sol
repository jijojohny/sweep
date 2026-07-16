// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MonSweep} from "../src/MonSweep.sol";
import {MockERC20, BrokenReturnERC20, RevertingERC20} from "../src/mocks/MockERC20.sol";

contract MonSweepTest is Test {
    MonSweep public sweeper;
    MockERC20 public a;
    MockERC20 public b;
    address public user = makeAddr("user");
    address public sink = makeAddr("sink");

    function setUp() public {
        sweeper = new MonSweep(sink);
        a = new MockERC20("DustA", "DSTA");
        b = new MockERC20("DustB", "DSTB");

        a.mint(user, 100e18);
        b.mint(user, 50e18);

        vm.startPrank(user);
        a.approve(address(sweeper), type(uint256).max);
        b.approve(address(sweeper), type(uint256).max);
        vm.stopPrank();
    }

    function test_DefaultSinkIsDeadWhenZero() public {
        MonSweep s = new MonSweep(address(0));
        assertEq(s.sink(), address(0x000000000000000000000000000000000000dEaD));
    }

    function test_SweepBatch() public {
        address[] memory tokens = new address[](2);
        tokens[0] = address(a);
        tokens[1] = address(b);

        vm.prank(user);
        uint256 succeeded = sweeper.sweep(tokens);

        assertEq(succeeded, 2);
        assertEq(a.balanceOf(user), 0);
        assertEq(b.balanceOf(user), 0);
        assertEq(a.balanceOf(sink), 100e18);
        assertEq(b.balanceOf(sink), 50e18);
        assertEq(sweeper.totalTokensSwept(), 2);
        assertEq(sweeper.sweptByUser(user), 2);
    }

    function test_SkipsZeroBalance() public {
        MockERC20 empty = new MockERC20("Empty", "EMP");
        address[] memory tokens = new address[](2);
        tokens[0] = address(empty);
        tokens[1] = address(a);

        vm.prank(user);
        a.approve(address(sweeper), type(uint256).max);

        vm.prank(user);
        uint256 succeeded = sweeper.sweep(tokens);

        assertEq(succeeded, 1);
        assertEq(sweeper.totalTokensSwept(), 1);
    }

    function test_BadTokenDoesNotBrickBatch() public {
        RevertingERC20 bad = new RevertingERC20();
        bad.mint(user, 1e18);

        vm.startPrank(user);
        bad.approve(address(sweeper), type(uint256).max);
        vm.stopPrank();

        address[] memory tokens = new address[](2);
        tokens[0] = address(bad);
        tokens[1] = address(a);

        vm.prank(user);
        uint256 succeeded = sweeper.sweep(tokens);

        assertEq(succeeded, 1);
        assertEq(a.balanceOf(sink), 100e18);
        assertEq(bad.balanceOf(user), 1e18);
    }

    function test_BrokenReturnTokenDoesNotBrickBatch() public {
        BrokenReturnERC20 bad = new BrokenReturnERC20();
        bad.mint(user, 1e18);

        vm.startPrank(user);
        bad.approve(address(sweeper), type(uint256).max);
        vm.stopPrank();

        address[] memory tokens = new address[](2);
        tokens[0] = address(bad);
        tokens[1] = address(b);

        vm.prank(user);
        uint256 succeeded = sweeper.sweep(tokens);

        assertEq(succeeded, 1);
        assertEq(b.balanceOf(sink), 50e18);
    }

    function test_RevertEmptyList() public {
        address[] memory tokens = new address[](0);
        vm.prank(user);
        vm.expectRevert(MonSweep.EmptyTokenList.selector);
        sweeper.sweep(tokens);
    }

    function test_EmitsEvents() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(a);

        vm.expectEmit(true, true, true, true);
        emit MonSweep.TokenSwept(user, address(a), 100e18, sink);

        vm.expectEmit(true, false, false, true);
        emit MonSweep.BatchSwept(user, 1, 1);

        vm.prank(user);
        sweeper.sweep(tokens);
    }

    function test_SweepToCustomSink() public {
        address treasury = makeAddr("treasury");
        address[] memory tokens = new address[](1);
        tokens[0] = address(a);

        vm.prank(user);
        uint256 succeeded = sweeper.sweepTo(tokens, treasury);

        assertEq(succeeded, 1);
        assertEq(a.balanceOf(treasury), 100e18);
        assertEq(a.balanceOf(sink), 0);
    }

    function test_SweepToZeroUsesDefaultSink() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(a);

        vm.prank(user);
        sweeper.sweepTo(tokens, address(0));

        assertEq(a.balanceOf(sink), 100e18);
    }

    function test_SweepAmountsPartial() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(a);
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 40e18;

        vm.prank(user);
        uint256 succeeded = sweeper.sweepAmounts(tokens, amounts, sink);

        assertEq(succeeded, 1);
        assertEq(a.balanceOf(user), 60e18);
        assertEq(a.balanceOf(sink), 40e18);
    }

    function test_SweepAmountsZeroMeansFull() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(b);
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 0;

        vm.prank(user);
        sweeper.sweepAmounts(tokens, amounts, address(0));

        assertEq(b.balanceOf(user), 0);
        assertEq(b.balanceOf(sink), 50e18);
    }

    function test_RescueToken() public {
        a.mint(address(sweeper), 7e18);
        address recipient = makeAddr("recipient");

        sweeper.rescueToken(address(a), recipient, 7e18);
        assertEq(a.balanceOf(recipient), 7e18);
    }

    function test_RescueOnlyOwner() public {
        a.mint(address(sweeper), 1e18);
        vm.prank(user);
        vm.expectRevert(MonSweep.NotOwner.selector);
        sweeper.rescueToken(address(a), user, 1e18);
    }
}
