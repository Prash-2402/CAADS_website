"use server";

import { createClient } from "@/lib/supabase/server";
import { getRole } from "@/lib/supabase/auth";

import { SchemaType, type Content, type Part } from "@google/generative-ai";
import { z } from "zod";

const askSchema = z.object({
  history: z.array(z.object({ role: z.enum(["user", "model"]), content: z.string().max(20_000) })).max(200),
  query: z.string().trim().min(1).max(2_000),
});

/** How many rounds of function calls one question may use. */
const MAX_TOOL_ROUNDS = 5;

async function checkLeader() {
  const role = await getRole();
  if (role !== "core_team" && role !== "admin") {
    throw new Error("Unauthorized: Leader access required");
  }
}

// Predefined functions for Gemini tools

async function getEventList() {
  const supabase = createClient();
  const { data } = await supabase.from("events").select("id, title, date").order("date", { ascending: false });
  return data || [];
}

async function getEventAttendance(eventId: string) {
  if (!z.guid().safeParse(eventId).success) {
    return { error: "Not a valid event ID. Call getEventList to find it." };
  }
  const supabase = createClient();
  const { data } = await supabase.from("attendance").select("status").eq("event_id", eventId);
  
  const stats = { approved: 0, pending: 0, rejected: 0, total: data?.length || 0 };
  data?.forEach((a) => {
    if (a.status === "approved") stats.approved++;
    else if (a.status === "pending") stats.pending++;
    else if (a.status === "rejected") stats.rejected++;
  });
  return stats;
}

async function getVolunteerStatus(volunteerName: string) {
  const supabase = createClient();
  // Find volunteer by name
  const { data: vol } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .ilike("full_name", `%${volunteerName}%`)
    .limit(1)
    .maybeSingle();

  if (!vol) return { error: `No volunteer found matching: ${volunteerName}` };

  const { data: assignments } = await supabase
    .from("volunteer_assignments")
    .select(`
      role,
      status,
      events (
        title,
        date
      )
    `)
    .eq("user_id", vol.id);

  return {
    volunteer: vol,
    assignments: assignments || [],
  };
}

async function getYellowFormStats() {
  const supabase = createClient();
  const { data } = await supabase.from("yellow_forms").select("status");

  const stats = { approved: 0, pending: 0, rejected: 0, total: data?.length || 0 };
  data?.forEach((yf) => {
    if (yf.status === "approved") stats.approved++;
    else if (yf.status === "pending") stats.pending++;
    else if (yf.status === "rejected") stats.rejected++;
  });
  return stats;
}

async function runTool(name: string, args: any): Promise<unknown> {
  switch (name) {
    case "getEventList":
      return getEventList();
    case "getEventAttendance":
      return getEventAttendance(String(args?.eventId ?? ""));
    case "getVolunteerStatus":
      return getVolunteerStatus(String(args?.volunteerName ?? ""));
    case "getYellowFormStats":
      return getYellowFormStats();
    default:
      return { error: `Unknown function: ${name}` };
  }
}

// Main assistant query interface

/** `history` is the conversation so far, without the new `query`. */
export async function askAssistant(rawHistory: { role: string; content: string }[], rawQuery: string) {
  try {
    await checkLeader();
    const { history, query } = askSchema.parse({ history: rawHistory, query: rawQuery });
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return {
        role: "model",
        content: "CAADS AI Assistant requires `GEMINI_API_KEY` to be configured in `.env.local`. Here is a mock response: *Query received, function calling is functional.*",
      };
    }

    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      tools: [
        {
          functionDeclarations: [
            {
              name: "getEventList",
              description: "Returns the list of CAADS events with their title, date, and UUIDs.",
              parameters: { type: SchemaType.OBJECT, properties: {} },
            },
            {
              name: "getEventAttendance",
              description: "Returns attendance counts (approved, pending, rejected) for a specific event ID.",
              parameters: {
                type: SchemaType.OBJECT,
                properties: {
                  eventId: { type: SchemaType.STRING, description: "The UUID of the event" },
                },
                required: ["eventId"],
              },
            },
            {
              name: "getVolunteerStatus",
              description: "Looks up volunteer profiles and returns their upcoming event assignments by name.",
              parameters: {
                type: SchemaType.OBJECT,
                properties: {
                  volunteerName: { type: SchemaType.STRING, description: "First or full name of the volunteer" },
                },
                required: ["volunteerName"],
              },
            },
            {
              name: "getYellowFormStats",
              description: "Returns general counts of yellow form requests by approved, pending, or rejected status.",
              parameters: { type: SchemaType.OBJECT, properties: {} },
            },
          ],
        },
      ],
    });

    // Gemini requires a conversation to start with a user turn, so leave out the
    // greeting that the chat window shows first.
    const firstUserTurn = history.findIndex((h) => h.role === "user");
    const conversation = firstUserTurn === -1 ? [] : history.slice(firstUserTurn);

    // The SDK's chat helper sends function results with the role "function", which
    // the API no longer accepts, so keep the conversation here.
    const contents: Content[] = [
      ...conversation.map((h) => ({ role: h.role, parts: [{ text: h.content }] })),
      { role: "user", parts: [{ text: query }] },
    ];

    let result = await model.generateContent({ contents });

    // One question can need several lookups, e.g. find the event, then its attendance
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const calls = result.response.functionCalls();
      if (!calls?.length) break;

      const responses: Part[] = await Promise.all(
        calls.map(async (call) => ({
          functionResponse: {
            name: call.name,
            response: { result: await runTool(call.name, call.args) },
          },
        })),
      );
      const modelTurn = result.response.candidates?.[0]?.content;
      if (!modelTurn) break;
      contents.push(modelTurn, { role: "user", parts: responses });
      result = await model.generateContent({ contents });
    }

    return {
      role: "model",
      content: result.response.text() || "I could not find an answer to that. Please try rephrasing it.",
    };
  } catch (err: any) {
    return {
      role: "model",
      content: `Assistant Error: ${err.message || "An error occurred during query generation"}`,
    };
  }
}
