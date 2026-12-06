import {test} from "@playwright/test";
import {verifyClassic} from "./helpers/classic";
test.use({viewport:{width:390,height:844},hasTouch:true});
for(const locale of ["en","zh-CN"] as const)test(locale+": Classic joker, scoring and timer rules",async({page,context},info)=>{await verifyClassic(page,context,info,locale,false);});
