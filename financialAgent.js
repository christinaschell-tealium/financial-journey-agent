import {
  hostedMcpTool,
  RunContext,
  Agent,
  Runner,
  withTrace,
} from "@openai/agents";
import 'dotenv/config';
import { z } from "zod";

// Tealium MCP tool (this is exactly from your snippet)
const mcp = hostedMcpTool({
  serverLabel: "tealium_personalization_mcp",
  allowedTools: [
    "getPersonalizationContentByAnonymousId",
    "getPersonalizationContentByVisitorId",
  ],
  headers: {
    "X-Tealium-Api-Key": process.env.TEALIUM_MCP_API_KEY,
  },
  requireApproval: "never",
  serverUrl:
    "https://us-west-2.prod.developer.tealiumapis.com/v1/personalization/mcp",
  serverDescription: "Tealium MCP API",
});

// Schema for the output your agent returns
const FinancialJourneyAgentSchema = z.object({
  next_best_step: z.enum([
    "resume_application",
    "activate_card",
    "manage_card",
    "start_new_application",
    "contact_support",
    "none"
  ]),
  risk_block: z.boolean(),
  banner_message: z.string().nullable(), 
});

// Context type
/**
 * @typedef {Object} FinancialJourneyAgentContext
 * @property {string|null} stateCustomerEmail
 * @property {string|null} stateTealiumVisitorId
 */

/**
 * Instructions function – uses the context values in the prompt
 * @param {RunContext<FinancialJourneyAgentContext>} runContext
 * @param {Agent<FinancialJourneyAgentContext>} _agent
 */
const financialJourneyAgentInstructions = (runContext, _agent) => {
  const { stateCustomerEmail, stateTealiumVisitorId } = runContext.context;
  return `You are a decisioning agent for a financial website.
You will always receive a message that includes EITHER:
customer_email: ... (may be empty or "null")
tealium_visitor_id: ... (may be empty or "null")

Use the following rules to choose which MCP tool to call:

If customer_email is present and not empty, and tealium_visitor_id is empty or "null":
Call the MCP tool getPersonalizationContentByVisitorId with these EXACT parameters:
attributeId: "5424"
attributeValue: the customer_email string you received
origin: "https://financial.tealiumdemo.com"
profile: "financial"
referer: "https://financial.tealiumdemo.com/account"
account: "tealium-showcase"
engineId: "${process.env.TEALIUM_MOMENTS_ENGINE_ID}"

If tealium_visitor_id is present and not empty:
Call the MCP tool getPersonalizationContentByAnonymousId with these EXACT parameters:
visitorId: the tealium_visitor_id string you received
origin: "https://financial.tealiumdemo.com"
profile: "financial"
referer: "https://financial.tealiumdemo.com/account"
account: "tealium-showcase"
engineId: "${process.env.TEALIUM_MOMENTS_ENGINE_ID}"
suppressNotFound: false

If both identifiers are present, prefer the tealium_visitor_id path.

After calling the tool and receiving the personalization response, apply the business rules to decide:
next_best_step
risk_block
banner_message

Then respond ONLY with JSON matching the configured response format.

customer_email: ${stateCustomerEmail}
tealium_visitor_id: ${stateTealiumVisitorId}
`;
};

// The agent definition
const financialJourneyAgent = new Agent({
  name: "Financial Journey Agent",
  instructions: financialJourneyAgentInstructions,
  model: "gpt-4.1-mini",
  tools: [mcp],
  outputType: FinancialJourneyAgentSchema,
  modelSettings: {
    temperature: 0.0,
    topP: 1,
    maxTokens: 256,
    store: false,
    toolChoice: "required",
  },
});

/**
 * Our own nicer input shape
 * @typedef {Object} WorkflowInput
 * @property {string|null} customer_email
 * @property {string|null} tealium_visitor_id
 */

/**
 * Main entrypoint used by your Express API
 * @param {WorkflowInput} workflow
 */
export const runWorkflow = async (workflow) => {
  
      const state = {
        customer_email: workflow.customer_email || null,
        tealium_visitor_id: workflow.tealium_visitor_id || null,
      };

      const text = `customer_email: ${state.customer_email || ""}\ntealium_visitor_id: ${
        state.tealium_visitor_id || ""
      }`;

      const conversationHistory = [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text
            }
          ]
        }
      ];

      const runner = new Runner({
        traceMetadata: {
          __trace_source__: "agent-builder",
          workflow_id:
            "wf_6939cd8bdb4c8190b9ff4615dbac67480462442cd4bdc532",
        },
      });

      const resultTemp = await runner.run(
        financialJourneyAgent,
        conversationHistory,
        {
          context: {
            stateCustomerEmail: state.customer_email,
            stateTealiumVisitorId: state.tealium_visitor_id,
          },
        }
      );

      if (!resultTemp.finalOutput) {
        throw new Error("Agent result is undefined");
      }

      return {
        output_text: JSON.stringify(resultTemp.finalOutput),
        output_parsed: resultTemp.finalOutput,
      };
    
};

