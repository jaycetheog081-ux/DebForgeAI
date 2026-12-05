
"use client";

import { useRef, useState } from "react";
import {
  Bot, Package, Upload, Code2, Terminal, ShieldCheck,
  Sparkles, FileCode2, Download, LoaderCircle, Cpu
} from "lucide-react";

type Project = {
  name: string;
  bundleId: string;
  version: string;
  author: string;
  architecture: "iphoneos-arm" | "iphoneos-arm64";
  rootless: boolean;
  minimumIOS: string;
  language: string;
  description: string;
  dependencies: string[];
  notes: string[];
  files: { path: string; content: string }[];
};

type Result = {
  project: Project;
  explanation: string;
};

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [rootless, setRootless] = useState("rootless");
  const [ios, setIos] = useState("12.0");
  const [language, setLanguage] = useState("Objective-C");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [validation, setValidation] = useState<any>(null);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  async function generate() {
    if (!prompt.trim() || loading) return;

    const api = process.env.NEXT_PUBLIC_DEBFORGE_API_URL;

    if (!api) {
      setError(
        "AI backend is not configured yet. The website is deployed separately from the AI engine."
      );
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setValidation(null);
    setLogs(["[+] Initializing DebForge AI..."]);

    try {
      const sourceFiles = await Promise.all(
        files.map(async file => ({
          name: file.name,
          content: await file.text()
        }))
      );

      setLogs(previous => [
        ...previous,
        "[+] Reading source files...",
        "[+] Preparing jailbreak configuration...",
        "[+] Connecting to hybrid AI engine..."
      ]);

      const response = await fetch(
        `${api.replace(/\/+$/, "")}/generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            prompt: [
              prompt,
              `Target environment: ${rootless}.`,
              `Minimum iOS: ${ios}.`,
              `Preferred language: ${language}.`,
              "Generate a complete Theos Debian tweak project."
            ].join("\n"),
            files: sourceFiles
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Generation failed.");
      }

      setResult(data.result);
      setValidation(data.validation);

      setLogs(previous => [
        ...previous,
        "[+] AI generation complete.",
        "[+] Project structure received.",
        data.validation?.valid
          ? "[+] Static validation passed."
          : "[!] Validation issues detected.",
        "[+] Project ready."
      ]);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unknown error."
      );

      setLogs(previous => [
        ...previous,
        "[-] Generation failed."
      ]);
    } finally {
      setLoading(false);
    }
  }

  function downloadFile(content: string, name: string) {
    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = name.split("/").pop() || "source.txt";
    anchor.click();

    URL.revokeObjectURL(url);
  }

  function downloadSource() {
    if (!result) return;

    const content = result.project.files.map(file =>
      `===== ${file.path} =====\n${file.content}`
    ).join("\n\n");

    downloadFile(
      content,
      `${result.project.name}-source.txt`
    );
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandIcon">
            <Package size={23}/>
          </div>
          <div>
            <strong>DebForge</strong>
            <span>AI DEVELOPMENT STUDIO</span>
          </div>
        </div>

        <div className="sideLabel">WORKSPACE</div>

        <div className="navItem active">
          <Sparkles size={17}/> AI Generator
        </div>
        <div className="navItem">
          <Code2 size={17}/> Source Editor
        </div>
        <div className="navItem">
          <Terminal size={17}/> Build Console
        </div>
        <div className="navItem">
          <Package size={17}/> Packages
        </div>

        <div className="sidebarBottom">
          <div className="engineStatus">
            <span className="statusDot"/>
            HYBRID ENGINE
          </div>
          <span className="muted">DEBFORGE v0.2.0</span>
        </div>
      </aside>

      <section className="main">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> AI Generator
          </div>
          <div className="topStatus">
            <Cpu size={15}/> HYBRID ENGINE
          </div>
        </header>

        <div className="content">
          <div className="heading">
            <div>
              <div className="eyebrow">
                JAILBREAK DEVELOPMENT ENGINE
              </div>
              <h1>What are we building?</h1>
              <p>
                Describe a tweak or provide existing source code.
              </p>
            </div>
            <div className="headingIcon">
              <Bot size={30}/>
            </div>
          </div>

          <section className="panel generator">
            <div className="panelHeader">
              <span>
                <Sparkles size={16}/> PROJECT INSTRUCTIONS
              </span>
              <span className="muted">NATURAL LANGUAGE</span>
            </div>

            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Example: Create an iOS 7-style Control Center for iOS 12 on the iPad mini 2. Use Objective-C and Logos..."
            />

            <div className="uploadRow">
              <button
                className="secondaryButton"
                onClick={() => fileInput.current?.click()}
              >
                <Upload size={15}/> Add source files
              </button>

              <input
                ref={fileInput}
                type="file"
                multiple
                hidden
                accept=".m,.h,.mm,.xm,.x,.c,.cpp,.swift,.plist,.xml,.txt,.mk"
                onChange={e => {
                  const selected = Array.from(
                    e.target.files || []
                  );

                  setFiles(previous =>
                    [...previous, ...selected].slice(0, 40)
                  );

                  e.target.value = "";
                }}
              />

              <span className="muted">
                {files.length} source file(s) attached
              </span>
            </div>

            {files.length > 0 && (
              <div className="fileChips">
                {files.map((file, index) => (
                  <span key={`${file.name}-${index}`}>
                    <FileCode2 size={13}/>
                    {file.name}
                    <button
                      onClick={() =>
                        setFiles(previous =>
                          previous.filter((_, i) => i !== index)
                        )
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="settingsGrid">
              <label>
                PACKAGE TYPE
                <select
                  value={rootless}
                  onChange={e => setRootless(e.target.value)}
                >
                  <option value="rootless">Rootless</option>
                  <option value="rootful">Rootful</option>
                </select>
              </label>

              <label>
                MINIMUM iOS
                <select
                  value={ios}
                  onChange={e => setIos(e.target.value)}
                >
                  {[
                    "7.0","9.0","11.0","12.0","13.0",
                    "14.0","15.0","16.0","17.0","18.0","26.0"
                  ].map(v => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </label>

              <label>
                LANGUAGE
                <select
                  value={language}
                  onChange={e => setLanguage(e.target.value)}
                >
                  {[
                    "Objective-C","Logos","Swift","C","C++",
                    "Objective-C++"
                  ].map(v => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </div>

            <button
              className="generateButton"
              onClick={generate}
              disabled={loading || !prompt.trim()}
            >
              {loading
                ? <LoaderCircle className="spin" size={17}/>
                : <Sparkles size={17}/>
              }
              {loading
                ? "Generating project..."
                : "Generate jailbreak project"
              }
            </button>
          </section>

          {error && (
            <div className="errorBox">[-] {error}</div>
          )}

          <section className="panel console">
            <div className="panelHeader">
              <span>
                <Terminal size={16}/> ACTIVITY LOG
              </span>
              <span className="muted">DEBFORGE SYSTEM</span>
            </div>

            <div className="terminal">
              {logs.length === 0
                ? <span className="muted">
                    Awaiting instructions...
                  </span>
                : logs.map((line, index) => (
                    <div
                      key={index}
                      className={line.startsWith("[-]") ? "logError" : ""}
                    >
                      {line}
                    </div>
                  ))
              }
              {loading && <div className="cursor">_</div>}
            </div>
          </section>

          {result && (
            <section className="panel result">
              <div className="resultHeader">
                <div>
                  <div className="eyebrow">
                    GENERATION COMPLETE
                  </div>
                  <h2>{result.project.name}</h2>
                  <p>{result.explanation}</p>
                </div>
                <div className="resultIcon">
                  <Package size={25}/>
                </div>
              </div>

              <div className="projectMeta">
                <div>
                  <span>VERSION</span>
                  {result.project.version}
                </div>
                <div>
                  <span>LANGUAGE</span>
                  {result.project.language}
                </div>
                <div>
                  <span>ENVIRONMENT</span>
                  {result.project.rootless ? "Rootless" : "Rootful"}
                </div>
                <div>
                  <span>MINIMUM iOS</span>
                  {result.project.minimumIOS}
                </div>
              </div>

              <div className="validation">
                <ShieldCheck size={17}/>
                {validation?.valid
                  ? "Static checks passed"
                  : "Validation issues found"
                }
              </div>

              {validation?.errors?.map((item: string, i: number) => (
                <div className="validationError" key={i}>
                  [-] {item}
                </div>
              ))}

              {validation?.warnings?.map((item: string, i: number) => (
                <div className="validationWarning" key={i}>
                  [!] {item}
                </div>
              ))}

              <div className="fileEditor">
                <div className="fileList">
                  <div className="fileListTitle">
                    PROJECT FILES
                  </div>

                  {result.project.files.map((file, index) => (
                    <button
                      key={file.path}
                      className={
                        selectedFile === index ? "selectedFile" : ""
                      }
                      onClick={() => setSelectedFile(index)}
                    >
                      <FileCode2 size={14}/>
                      {file.path}
                    </button>
                  ))}
                </div>

                <div className="codePreview">
                  <div className="codeHeader">
                    {result.project.files[selectedFile]?.path}
                    <button
                      onClick={() => {
                        const file = result.project.files[selectedFile];
                        if (file) downloadFile(file.content, file.path);
                      }}
                    >
                      Download file
                    </button>
                  </div>

                  <pre>
                    {result.project.files[selectedFile]?.content}
                  </pre>
                </div>
              </div>

              <button
                className="generateButton"
                onClick={downloadSource}
              >
                <Download size={17}/> Export source project
              </button>

              <div className="buildNotice">
                <Package size={17}/>
                <div>
                  <strong>Build worker integration pending</strong>
                  <p>
                    The source project is generated. Connect the
                    GitHub Actions worker to produce installable
                    Debian packages.
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      </section>
    </main>
  );
}
