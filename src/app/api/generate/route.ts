
import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { DEBFORGE_SYSTEM_PROMPT } from "@/lib/prompt";
import {
  MAX_FILES,
  MAX_FILE_SIZE,
  MAX_TOTAL_SIZE,
  validateProjectShape
} from "@/lib/debforge";
import { validateProject } from "@/lib/validator";

export const runtime = "nodejs";
export const maxDuration = 120;

const requestSchema = z.object({
  prompt: z.string().min(5).max(12000),
  files: z.array(
    z.object({
      name: z.string().min(1).max(200),
      content: z.string()
    })
  ).max(MAX_FILES).default([])
});

export async function POST(request: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OpenAI API key is not configured." },
        { status: 503 }
      );
    }

    const raw = await request.json();
    const parsed = requestSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request.", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const { prompt, files } = parsed.data;

    let totalSize = 0;

    for (const file of files) {
      const size = Buffer.byteLength(file.content, "utf8");
      totalSize += size;

      if (size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `Source file too large: ${file.name}` },
          { status: 413 }
        );
      }
    }

    if (totalSize > MAX_TOTAL_SIZE) {
      return NextResponse.json(
        { error: "Total source size exceeds 1 MB." },
        { status: 413 }
      );
    }

    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const input = [
      `USER REQUEST:\n${prompt}`,
      "\nEXISTING SOURCE FILES:",
      ...files.map(file =>
        `\n--- FILE: ${file.name} ---\n${file.content}\n--- END FILE ---`
      )
    ].join("\n");

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-5.3-codex",
      instructions: DEBFORGE_SYSTEM_PROMPT,
      input
    });

    const output = response.output_text;

    if (!output) {
      throw new Error("AI returned an empty response.");
    }

    const json = output
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    let result: unknown;

    try {
      result = JSON.parse(json);
    } catch {
      return NextResponse.json(
        {
          error: "AI returned invalid project JSON.",
          rawOutput: output.slice(0, 3000)
        },
        { status: 502 }
      );
    }

    if (!validateProjectShape(result)) {
      return NextResponse.json(
        { error: "AI generated an invalid project structure." },
        { status: 502 }
      );
    }

    const validation = validateProject(result.project);

    return NextResponse.json({
      success: true,
      result,
      validation
    });

  } catch (error) {
    console.error("DebForge generation error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Generation failed."
      },
      { status: 500 }
    );
  }
}
