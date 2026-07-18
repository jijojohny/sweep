// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {MonSweepSwap} from "../src/MonSweepSwap.sol";
import {MonSweepPermit2} from "../src/MonSweepPermit2.sol";

/// @notice Deploy swap + Permit2 sweepers.
/// env: DEX_ROUTER (optional), PERMIT2 (default Uniswap Permit2), SWEEP_SINK (optional)
contract DeployAdvanced is Script {
    address constant DEFAULT_PERMIT2 = 0x000000000022D473030F116dDEE9F6B43aC78BA3;
    address constant DEFAULT_SINK = 0x000000000000000000000000000000000000dEaD;

    function run() external {
        address router = vm.envOr("DEX_ROUTER", address(0));
        address permit2 = vm.envOr("PERMIT2", DEFAULT_PERMIT2);
        address sink = vm.envOr("SWEEP_SINK", DEFAULT_SINK);

        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);

        MonSweepSwap swapper = new MonSweepSwap(router, sink);
        MonSweepPermit2 p2 = new MonSweepPermit2(permit2, sink);

        console2.log("MonSweepSwap", address(swapper));
        console2.log("MonSweepPermit2", address(p2));
        console2.log("router", router);
        console2.log("permit2", permit2);
        console2.log("sink", sink);

        vm.stopBroadcast();
    }
}
