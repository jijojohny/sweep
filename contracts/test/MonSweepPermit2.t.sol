// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MonSweepPermit2} from "../src/MonSweepPermit2.sol";
import {IAllowanceTransfer} from "../src/interfaces/IAllowanceTransfer.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";
import {MockPermit2} from "../src/mocks/MockPermit2.sol";

contract MonSweepPermit2Test is Test {
    MonSweepPermit2 public sweeper;
    MockPermit2 public permit2;
    MockERC20 public a;
    MockERC20 public b;
    address public user = makeAddr("user");
    address public sink = makeAddr("sink");

    function setUp() public {
        permit2 = new MockPermit2();
        sweeper = new MonSweepPermit2(address(permit2), sink);
        a = new MockERC20("DustA", "DSTA");
        b = new MockERC20("DustB", "DSTB");

        a.mint(user, 100e18);
        b.mint(user, 50e18);

        // User approves MockPermit2 (as with real Permit2)
        vm.startPrank(user);
        a.approve(address(permit2), type(uint256).max);
        b.approve(address(permit2), type(uint256).max);
        vm.stopPrank();
    }

    function _batch(address[] memory tokens, uint160[] memory amts)
        internal
        view
        returns (IAllowanceTransfer.PermitBatch memory)
    {
        IAllowanceTransfer.PermitDetails[] memory details =
            new IAllowanceTransfer.PermitDetails[](tokens.length);
        for (uint256 i = 0; i < tokens.length; i++) {
            details[i] = IAllowanceTransfer.PermitDetails({
                token: tokens[i],
                amount: amts[i],
                expiration: uint48(block.timestamp + 1 days),
                nonce: 0
            });
        }
        return IAllowanceTransfer.PermitBatch({
            details: details,
            spender: address(sweeper),
            sigDeadline: block.timestamp + 1 days
        });
    }

    function test_SweepWithPermit2() public {
        address[] memory tokens = new address[](2);
        tokens[0] = address(a);
        tokens[1] = address(b);
        uint160[] memory amts = new uint160[](2);
        amts[0] = uint160(100e18);
        amts[1] = uint160(50e18);

        IAllowanceTransfer.PermitBatch memory batch = _batch(tokens, amts);

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 100e18;
        amounts[1] = 50e18;

        vm.prank(user);
        uint256 succeeded =
            sweeper.sweepWithPermit2(batch, hex"00", tokens, amounts, address(0));

        assertEq(succeeded, 2);
        assertEq(a.balanceOf(user), 0);
        assertEq(b.balanceOf(user), 0);
        assertEq(a.balanceOf(sink), 100e18);
        assertEq(b.balanceOf(sink), 50e18);
        assertEq(sweeper.totalTokensSwept(), 2);
        assertEq(sweeper.sweptByUser(user), 2);
    }

    function test_SweepToAfterPermit() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(a);
        uint160[] memory amts = new uint160[](1);
        amts[0] = type(uint160).max;

        IAllowanceTransfer.PermitBatch memory batch = _batch(tokens, amts);

        // Establish Permit2 allowance via permit+partial sweep
        uint256[] memory first = new uint256[](1);
        first[0] = 40e18;

        vm.prank(user);
        sweeper.sweepWithPermit2(batch, hex"00", tokens, first, sink);

        assertEq(a.balanceOf(sink), 40e18);
        assertEq(a.balanceOf(user), 60e18);

        // Subsequent sweep without new permit (unlimited allowance remains)
        uint256[] memory second = new uint256[](1);
        second[0] = 60e18;

        address treasury = makeAddr("treasury");
        vm.prank(user);
        uint256 succeeded = sweeper.sweepTo(tokens, second, treasury);

        assertEq(succeeded, 1);
        assertEq(a.balanceOf(user), 0);
        assertEq(a.balanceOf(treasury), 60e18);
        assertEq(sweeper.totalTokensSwept(), 2);
    }

    function test_ZeroAmountSkips() public {
        address[] memory tokens = new address[](2);
        tokens[0] = address(a);
        tokens[1] = address(b);
        uint160[] memory amts = new uint160[](2);
        amts[0] = uint160(100e18);
        amts[1] = uint160(50e18);

        IAllowanceTransfer.PermitBatch memory batch = _batch(tokens, amts);

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 100e18;
        amounts[1] = 0; // skip b

        vm.prank(user);
        uint256 succeeded =
            sweeper.sweepWithPermit2(batch, hex"00", tokens, amounts, sink);

        assertEq(succeeded, 1);
        assertEq(a.balanceOf(sink), 100e18);
        assertEq(b.balanceOf(user), 50e18);
    }

    function test_BadTokenDoesNotBrickBatch() public {
        MockERC20 unapproved = new MockERC20("Nope", "NOPE");
        unapproved.mint(user, 1e18);
        // no approve to permit2

        address[] memory tokens = new address[](2);
        tokens[0] = address(unapproved);
        tokens[1] = address(a);
        uint160[] memory amts = new uint160[](2);
        amts[0] = uint160(1e18);
        amts[1] = uint160(100e18);

        IAllowanceTransfer.PermitBatch memory batch = _batch(tokens, amts);

        uint256[] memory amounts = new uint256[](2);
        amounts[0] = 1e18;
        amounts[1] = 100e18;

        vm.prank(user);
        uint256 succeeded =
            sweeper.sweepWithPermit2(batch, hex"00", tokens, amounts, sink);

        assertEq(succeeded, 1);
        assertEq(a.balanceOf(sink), 100e18);
        assertEq(unapproved.balanceOf(user), 1e18);
    }

    function test_RevertEmptyList() public {
        address[] memory tokens = new address[](0);
        uint256[] memory amounts = new uint256[](0);
        IAllowanceTransfer.PermitBatch memory batch = IAllowanceTransfer.PermitBatch({
            details: new IAllowanceTransfer.PermitDetails[](0),
            spender: address(sweeper),
            sigDeadline: block.timestamp + 1
        });

        vm.prank(user);
        vm.expectRevert(MonSweepPermit2.EmptyTokenList.selector);
        sweeper.sweepWithPermit2(batch, hex"", tokens, amounts, sink);
    }

    function test_RescueToken() public {
        a.mint(address(sweeper), 3e18);
        address to = makeAddr("rescue");
        sweeper.rescueToken(address(a), to, 3e18);
        assertEq(a.balanceOf(to), 3e18);
    }

    function test_RescueOnlyOwner() public {
        a.mint(address(sweeper), 1e18);
        vm.prank(user);
        vm.expectRevert(MonSweepPermit2.NotOwner.selector);
        sweeper.rescueToken(address(a), user, 1e18);
    }
}
