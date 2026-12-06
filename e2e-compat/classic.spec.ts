import {test} from "@playwright/test";
import {verifyClassic} from "../e2e/helpers/classic";
for(const locale of ["en","zh-CN"] as const)test(locale+": Classic rules work on the first offline visit",async({page,context},info)=>{await verifyClassic(page,context,info,locale,true);});
