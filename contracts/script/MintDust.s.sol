// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {MockERC20} from "../src/mocks/MockERC20.sol";

/// @notice Mint a handful of dust tokens to a demo wallet on Monad testnet.
/// @dev forge script script/MintDust.s.sol:MintDust --rpc-url $RPC --broadcast --private-key $PK
contract MintDust is Script {
    function run() external {
        address to = vm.envAddress("DUST_TO");

        vm.startBroadcast();
        MockERC20 a = new MockERC20("Airdrop Dust", "AIRD");
        MockERC20 b = new MockERC20("Swap Dust", "SWPD");
        MockERC20 c = new MockERC20("Test Dust", "TSTD");
        a.mint(to, 0.0042e18);
        b.mint(to, 0.0001e18);
        c.mint(to, 3e15);
        vm.stopBroadcast();

        console2.log("AIRD", address(a));
        console2.log("SWPD", address(b));
        console2.log("TSTD", address(c));
    }
}
