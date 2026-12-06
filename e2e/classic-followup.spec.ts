import {test} from "@playwright/test";
import {verifyClassicFollowup} from "./helpers/classic-followup";
test.use({viewport:{width:390,height:844},hasTouch:true});
for(const locale of ["en","zh-CN"] as const)test(locale+": Classic blocked endings, joker reuse, timeout and series",async({page,context},info)=>{await verifyClassicFollowup(page,context,info,locale,false);});
