import express from "express";
import cors from "cors";
import { runWorkflow } from "./financialAgent.js"; // <-- import your agent

const app = express();
app.use(cors());
app.use(express.json());

// Health routes
app.get("/", (req, res) => {
  res.send("Financial Journey API is running");
});

app.get("/decision", (req, res) => {
  res.json({
    message: "Use POST /decision with JSON body",
    expected_body: {
      customer_email: "string",
      tealium_visitor_id: "string",
    },
  });
});

// Main decision endpoint
app.post("/decision", async (req, res) => {
  try {
    const { customer_email, tealium_visitor_id } = req.body || {};

    const wfResult = await runWorkflow({
      customer_email: customer_email || null,
      tealium_visitor_id: tealium_visitor_id || null,
    });

    // This is the JSON your Agent Builder schema defined:
    // { next_best_step, risk_block, banner_message }
    const decision = wfResult.output_parsed;

    res.json(decision);
  } catch (err) {
    console.error("Error calling Financial Journey Agent:");
    console.error(err);

    res.status(500).json({
      next_best_step: "none",
      risk_block: true,
      banner_message:
        "We are currently unable to access your profile. Please try again later.",
    });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Financial Journey API running on port ${port}`);
});
