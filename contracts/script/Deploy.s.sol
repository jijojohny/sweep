// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {MonSweep} from "../src/MonSweep.sol";

/// @notice Deploy MonSweep to Monad testnet (or any EVM).
/// @dev forge script script/Deploy.s.sol:Deploy --rpc-url $MONAD_RPC --broadcast --private-key $PK
contract Deploy is Script {
    function run() external {
        address sink = vm.envOr(
            "SWEEP_SINK", address(0x000000000000000000000000000000000000dEaD)
        );

        vm.startBroadcast();
        MonSweep sweeper = new MonSweep(sink);
        vm.stopBroadcast();

        console2.log("MonSweep deployed at:", address(sweeper));
        console2.log("Sink:", sweeper.sink());
    }
}
