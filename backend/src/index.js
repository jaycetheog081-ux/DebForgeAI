
const SYSTEM_PROMPT = `
You are DebForge AI, an expert iOS jailbreak tweak developer.

Generate complete Theos projects from the user's requirements and supplied source files.

Rules:
- Generate valid, complete source files.
- Support rootless and rootful jailbreak packaging.
- Include a Makefile and control file when appropriate.
- Use safe, relative project file paths.
- Never claim code was compiled or tested unless it actually was.
- Explain important compatibility limitations.
- Do not generate malware, credential theft, stealth surveillance, or destructive payloads.
- Return ONLY valid JSON matching this structure:

{
  "explanation": "Short explanation",
  "project": {
    "name": "TweakName",
    "bundleId": "com.example.tweak",
    "version": "1.0.0",
    "author": "DebForge AI",
    "architecture": "iphoneos-arm64",
    "rootless": true,
    "minimumIOS": "15.0",
    "language": "Objective-C",
    "description": "Description",
    "dependencies": [],
    "notes": [],
    "files": [
      {
        "path": "Makefile",
        "content": "file contents"
      }
    ]
  }
}
`;

const ALLOWED_ORIGIN = "https://jaycetheog081-ux.github.io";

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders
    }
  });
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function validateInput(body) {
  if (!body || typeof body !== "object") {
    return "Invalid request body.";
  }

  if (typeof body.prompt !== "string" || !body.prompt.trim()) {
    return "A prompt is required.";
  }

  if (body.prompt.length > 12000) {
    return "Prompt is too long. Maximum is 12,000 characters.";
  }

  if (body.files !== undefined && !Array.isArray(body.files)) {
    return "Files must be an array.";
  }

  const files = body.files || [];

  if (files.length > 40) {
    return "Maximum 40 source files allowed.";
  }

  let totalSize = 0;

  for (const file of files) {
    if (!file || typeof file !== "object") {
      return "Invalid source file.";
    }

    if (typeof file.name !== "string" || typeof file.content !== "string") {
      return "Each file needs a name and content.";
    }

    if (file.name.length > 200) {
      return "A source filename is too long.";
    }

    if (file.content.length > 100000) {
      return `File ${file.name} exceeds the 100 KB limit.`;
    }

    totalSize += file.content.length;
  }

  if (totalSize > 700000) {
    return "Combined source files exceed the 700 KB limit.";
  }

  return null;
}

function validateProject(project) {
  const warnings = [];

  if (!project || typeof project !== "object") {
    return {
      valid: false,
      error: "Gemini returned an invalid project."
    };
  }

  if (!Array.isArray(project.files)) {
    return {
      valid: false,
      error: "Generated project has no file list."
    };
  }

  if (project.files.length > 100) {
    return {
      valid: false,
      error: "Generated project contains too many files."
    };
  }

  if (
    typeof project.bundleId !== "string" ||
    !/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(project.bundleId)
  ) {
    warnings.push("Bundle identifier may be invalid.");
  }

  if (!project.files.some(file => file.path === "Makefile")) {
    warnings.push("Project is missing a Makefile.");
  }

  for (const file of project.files) {
    if (
      !file ||
      typeof file.path !== "string" ||
      typeof file.content !== "string"
    ) {
      return {
        valid: false,
        error: "Generated project contains an invalid file."
      };
    }

    const path = file.path;

    if (
      path.startsWith("/") ||
      path.includes("\\") ||
      path.split("/").some(part => part === ".." || part === "")
    ) {
      return {
        valid: false,
        error: `Unsafe project path: ${path}`
      };
    }

    if (path.length > 240 || file.content.length > 200000) {
      return {
        valid: false,
        error: `Generated file is too large: ${path}`
      };
    }
  }

  return {
    valid: true,
    warnings
  };
}

async function generateWithGemini(env, prompt, files) {
  const apiKey = env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Gemini API key is not configured.");
  }

  const model = env.GEMINI_MODEL || "gemini-3.8-flash";

  const sourceContext = files.length
    ? "\n\nUSER-SUPPLIED SOURCE FILES:\n" +
      files.map(file =>
        `\n--- ${file.name} ---\n${file.content}\n`
      ).join("\n")
    : "";

  const userPrompt = `
USER REQUEST:
${prompt}

${sourceContext}

Generate the complete project now.
`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 16000,
          responseMimeType: "application/json"
        }
      })
    }
  );

  const result = await response.json();

  if (!response.ok) {
    const message =
      result?.error?.message ||
      `Gemini API returned HTTP ${response.status}.`;

    throw new Error(message);
  }

  const generatedText =
    result?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

  if (!generatedText) {
    throw new Error("Gemini returned an empty response.");
  }

  let parsed;

  try {
    parsed = JSON.parse(generatedText);
  } catch {
    throw new Error("Gemini returned invalid JSON. Try again.");
  }

  return parsed;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");

    // Health endpoint is intentionally public.
    // This allows direct browser checks without an Origin header.
    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        success: true,
        service: "DebForge AI",
        engine: "Gemini",
        status: "online"
      });
    }

    // Handle browser preflight requests.
    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) {
        return new Response(null, { status: 403 });
      }

      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin)
      });
    }

    // Only allow requests from the DebForge AI website.
    if (origin !== ALLOWED_ORIGIN) {
      return json(
        { success: false, error: "Forbidden origin." },
        403
      );
    }

    if (url.pathname === "/generate" && request.method === "POST") {
      try {
        const contentLength = Number(
          request.headers.get("Content-Length") || 0
        );

        if (contentLength > 1000000) {
          return json(
            { success: false, error: "Request exceeds the 1 MB limit." },
            413,
            corsHeaders(origin)
          );
        }

        const rawBody = await request.text();

        if (rawBody.length > 1000000) {
          return json(
            { success: false, error: "Request exceeds the 1 MB limit." },
            413,
            corsHeaders(origin)
          );
        }

        let body;

        try {
          body = JSON.parse(rawBody);
        } catch {
          return json(
            { success: false, error: "Invalid JSON request." },
            400,
            corsHeaders(origin)
          );
        }

        const inputError = validateInput(body);

        if (inputError) {
          return json(
            { success: false, error: inputError },
            400,
            corsHeaders(origin)
          );
        }

        const files = body.files || [];

        // Optional Cloudflare rate-limit binding.
        if (env.GENERATION_LIMITER) {
          const key = request.headers.get("CF-Connecting-IP") || "unknown";
          const limit = await env.GENERATION_LIMITER.limit({ key });

          if (!limit.success) {
            return json(
              {
                success: false,
                error: "Too many requests. Please wait before trying again."
              },
              429,
              corsHeaders(origin)
            );
          }
        }

        const result = await generateWithGemini(
          env,
          body.prompt,
          files
        );

        const validation = validateProject(result.project);

        if (!validation.valid) {
          return json(
            {
              success: false,
              error: validation.error
            },
            502,
            corsHeaders(origin)
          );
        }

        return json(
          {
            success: true,
            result: {
              project: result.project,
              explanation: result.explanation || ""
            },
            validation
          },
          200,
          corsHeaders(origin)
        );
      } catch (error) {
        return json(
          {
            success: false,
            error: error.message || "Generation failed."
          },
          500,
          corsHeaders(origin)
        );
      }
    }

    return json(
      {
        success: false,
        error: "Not found."
      },
      404,
      origin === ALLOWED_ORIGIN ? corsHeaders(origin) : {}
    );
  }
};
