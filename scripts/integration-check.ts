import { integrationConfig } from "../src/lib/integration-config.ts";
const { ready,missing,errors } = integrationConfig(process.env);
console.log(JSON.stringify({ ready,mode: "Stripe test only",missing,errors },null,2));
process.exitCode = ready ? 0 : 1;
