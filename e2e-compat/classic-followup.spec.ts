import {test} from "@playwright/test";
import {verifyClassicFollowup} from "../e2e/helpers/classic-followup";
for(const locale of ["en","zh-CN"] as const)test(locale+": Classic corrections work on first offline use",async({page,context},info)=>{await verifyClassicFollowup(page,context,info,locale,true);});
