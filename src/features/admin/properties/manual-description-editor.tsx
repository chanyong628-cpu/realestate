"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Download,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  LoaderCircle,
  Minus,
  Paperclip,
  Quote,
  Strikethrough,
  Table2,
  Underline,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

// 수동등록 매물설명 편집기.
// 쓴 모양 그대로 저장되고, 엑셀에서 복사한 표는 표 모양 그대로 붙여넣어진다.
// 저장 직전에 서버에서 한 번 더 정리(허용된 태그만 남김)한다.

const MAX_WIDTH = 1600;
const TARGET_SIZE = 300 * 1024;
const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32];

async function compressImage(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  let width = bitmap.width;
  let height = bitmap.height;
  if (width > MAX_WIDTH) {
    height = Math.round((height * MAX_WIDTH) / width);
    width = MAX_WIDTH;
  }
  let quality = 0.82;
  let blob: Blob | null = null;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("사진을 변환할 수 없습니다.");
    context.drawImage(bitmap, 0, 0, width, height);
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality),
    );
    if (blob && blob.size <= TARGET_SIZE) break;
    quality = Math.max(0.58, quality - 0.06);
    width = Math.round(width * 0.9);
    height = Math.round(height * 0.9);
  }
  bitmap.close();
  if (!blob) throw new Error("사진을 압축하지 못했습니다.");
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, {
    type: "image/webp",
  });
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// 붙여넣은 HTML에서 표만 깔끔하게 뽑아낸다(엑셀·한글·웹 표 공통).
function cleanPastedTables(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const tables = Array.from(doc.querySelectorAll("table"));
  if (!tables.length) return null;
  return tables
    .filter((table) => !table.parentElement?.closest("table"))
    .map((table) => {
      const rows = Array.from(table.querySelectorAll("tr"))
        .map((row) => {
          const cells = Array.from(row.children)
            .filter((cell) => cell.tagName === "TD" || cell.tagName === "TH")
            .map((cell) => {
              const tag = cell.tagName.toLowerCase();
              const colspan = Number(cell.getAttribute("colspan")) || 1;
              const rowspan = Number(cell.getAttribute("rowspan")) || 1;
              const attrs =
                (colspan > 1 ? ` colspan="${colspan}"` : "") +
                (rowspan > 1 ? ` rowspan="${rowspan}"` : "");
              const text = (cell.textContent ?? "").replace(/ /g, " ").trim();
              const bold = /bold|[6-9]00/.test(
                (cell as HTMLElement).style.fontWeight || "",
              );
              const inner = escapeHtml(text).replace(/\n+/g, "<br>");
              return `<${tag}${attrs}>${bold ? `<b>${inner}</b>` : inner}</${tag}>`;
            })
            .join("");
          return cells ? `<tr>${cells}</tr>` : "";
        })
        .join("");
      return `<table><tbody>${rows}</tbody></table><p><br></p>`;
    })
    .join("");
}

// 탭으로 구분된 글(엑셀 복사 텍스트)을 표로 바꾼다.
function tsvToTable(text: string) {
  const lines = text.replace(/\r/g, "").split("\n").filter((line) => line.length);
  if (lines.length < 1 || !lines.some((line) => line.includes("\t"))) return null;
  const rows = lines
    .map(
      (line) =>
        `<tr>${line
          .split("\t")
          .map((cell) => `<td>${escapeHtml(cell.trim())}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  return `<table><tbody>${rows}</tbody></table><p><br></p>`;
}

const toolButton =
  "flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-60";

export function ManualDescriptionEditor({
  initialHtml,
}: {
  initialHtml: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [html, setHtml] = useState(initialHtml);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = initialHtml;
    // 처음 한 번만 채운다(입력 중 커서가 튀지 않게).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function sync() {
    setHtml(editorRef.current?.innerHTML ?? "");
  }

  function run(command: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand(command, false, value);
    sync();
  }

  function insertHtml(markup: string) {
    editorRef.current?.focus();
    document.execCommand("insertHTML", false, markup);
    sync();
  }

  function applyFontSize(size: string) {
    if (!size) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) {
      setError("글자 크기를 바꿀 글을 먼저 드래그해서 선택해 주세요.");
      return;
    }
    setError("");
    const text = escapeHtml(selection.toString());
    insertHtml(`<span style="font-size:${size}px">${text}</span>`);
  }

  function insertLink() {
    const url = window.prompt("연결할 주소(https://...)를 입력하세요.");
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      setError("주소는 https:// 로 시작해야 합니다.");
      return;
    }
    setError("");
    run("createLink", url);
  }

  function insertTable() {
    const rows = ["항목", "내용", "비고"]
      .map((cell) => `<th>${cell}</th>`)
      .join("");
    const body = [1, 2]
      .map(() => `<tr><td><br></td><td><br></td><td><br></td></tr>`)
      .join("");
    insertHtml(
      `<table><tbody><tr>${rows}</tr>${body}</tbody></table><p><br></p>`,
    );
  }

  async function uploadImage(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file || uploading) return;
    if (!file.type.startsWith("image/")) {
      setError("사진 파일만 올릴 수 있습니다.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const compressed = await compressImage(file);
      const body = new FormData();
      body.append("file", compressed);
      const response = await fetch("/api/admin/property-images", {
        method: "POST",
        body,
      });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) {
        throw new Error(result.error ?? "사진 저장에 실패했습니다.");
      }
      insertHtml(
        `<p style="text-align:center"><img src="${result.url}" alt="${escapeHtml(
          file.name.replace(/\.[^.]+$/, ""),
        )}"></p><p><br></p>`,
      );
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "사진 저장에 실패했습니다.",
      );
    } finally {
      setUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  }

  async function loadFile(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const isHtml = /\.html?$/i.test(file.name);
      insertHtml(
        isHtml
          ? text
          : text
              .split(/\r?\n/)
              .map((line) => `<p>${escapeHtml(line) || "<br>"}</p>`)
              .join(""),
      );
      setError("");
    } catch {
      setError("파일을 읽지 못했습니다. txt 또는 html 파일만 올릴 수 있습니다.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function download() {
    const blob = new Blob(
      [`<!doctype html><meta charset="utf-8">${editorRef.current?.innerHTML ?? ""}`],
      { type: "text/html;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "매물설명.html";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    const clipboard = event.clipboardData;
    const htmlData = clipboard.getData("text/html");
    const textData = clipboard.getData("text/plain");
    const tables = htmlData ? cleanPastedTables(htmlData) : null;
    if (tables) {
      event.preventDefault();
      insertHtml(tables);
      return;
    }
    const tsv = tsvToTable(textData);
    if (tsv) {
      event.preventDefault();
      insertHtml(tsv);
      return;
    }
    // 그 밖의 붙여넣기는 글자만 받아 줄바꿈을 유지한다(워드·웹의 지저분한 서식 방지).
    event.preventDefault();
    insertHtml(
      textData
        .replace(/\r/g, "")
        .split("\n")
        .map((line) => `<p>${escapeHtml(line) || "<br>"}</p>`)
        .join(""),
    );
  }

  const keepFocus = (event: React.MouseEvent) => event.preventDefault();

  return (
    <div>
      <input type="hidden" name="description_html" value={html} />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => uploadImage(event.target.files)}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.html,.htm,text/plain,text/html"
        className="hidden"
        onChange={(event) => loadFile(event.target.files)}
      />
      <div className="overflow-hidden rounded-xl border border-stone-300 bg-white">
        <div
          className="flex flex-wrap items-center gap-1.5 border-b border-stone-200 bg-stone-50 p-2"
          onMouseDown={keepFocus}
        >
          <button type="button" className={toolButton} title="제목 1" onClick={() => run("formatBlock", "h1")}><Heading1 size={16} /></button>
          <button type="button" className={toolButton} title="제목 2" onClick={() => run("formatBlock", "h2")}><Heading2 size={16} /></button>
          <button type="button" className={toolButton} title="제목 3" onClick={() => run("formatBlock", "h3")}><Heading3 size={16} /></button>
          <select
            defaultValue=""
            aria-label="글자 크기"
            onChange={(event) => {
              applyFontSize(event.target.value);
              event.target.value = "";
            }}
            className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-xs font-bold"
          >
            <option value="">글자 크기</option>
            {FONT_SIZES.map((size) => (
              <option key={size} value={size}>{size}px</option>
            ))}
          </select>
          <span className="mx-1 h-6 w-px bg-stone-300" />
          <button type="button" className={toolButton} title="굵게" onClick={() => run("bold")}><Bold size={16} /></button>
          <button type="button" className={toolButton} title="기울임" onClick={() => run("italic")}><Italic size={16} /></button>
          <button type="button" className={toolButton} title="밑줄" onClick={() => run("underline")}><Underline size={16} /></button>
          <button type="button" className={toolButton} title="취소선" onClick={() => run("strikeThrough")}><Strikethrough size={16} /></button>
          <span className="mx-1 h-6 w-px bg-stone-300" />
          <button type="button" className={toolButton} title="왼쪽 정렬" onClick={() => run("justifyLeft")}><AlignLeft size={16} /></button>
          <button type="button" className={toolButton} title="가운데 정렬" onClick={() => run("justifyCenter")}><AlignCenter size={16} /></button>
          <button type="button" className={toolButton} title="오른쪽 정렬" onClick={() => run("justifyRight")}><AlignRight size={16} /></button>
          <span className="mx-1 h-6 w-px bg-stone-300" />
          <button type="button" className={toolButton} title="글머리 목록" onClick={() => run("insertUnorderedList")}><List size={16} /></button>
          <button type="button" className={toolButton} title="번호 목록" onClick={() => run("insertOrderedList")}><ListOrdered size={16} /></button>
          <button type="button" className={toolButton} title="인용" onClick={() => run("formatBlock", "blockquote")}><Quote size={16} /></button>
          <button type="button" className={toolButton} title="구분선" onClick={() => run("insertHorizontalRule")}><Minus size={16} /></button>
          <button type="button" className={toolButton} title="링크" onClick={insertLink}><Link2 size={16} /></button>
          <button type="button" className={toolButton} title="표 넣기" onClick={insertTable}><Table2 size={16} /> 표</button>
          <button type="button" className={toolButton} title="사진 넣기" disabled={uploading} onClick={() => imageInputRef.current?.click()}>
            {uploading ? <LoaderCircle className="animate-spin" size={16} /> : <ImagePlus size={16} />} 사진
          </button>
          <button type="button" className={toolButton} title="글 파일(txt, html) 불러오기" onClick={() => fileInputRef.current?.click()}><Paperclip size={16} /> 파일 업로드</button>
          <button type="button" className={toolButton} title="작성한 내용을 html 파일로 저장" onClick={download}><Download size={16} /> 다운로드</button>
        </div>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="매물 설명"
          onInput={sync}
          onBlur={sync}
          onPaste={handlePaste}
          className="manual-description min-h-[420px] max-w-none bg-white p-5 text-base leading-8 text-stone-900 outline-none"
        />
      </div>
      {error && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          {error}
        </p>
      )}
      <p className="mt-2 text-xs leading-5 text-stone-500">
        여기에 쓴 내용이 공개 화면의 매물 설명에 쓴 그대로 표시됩니다. 엑셀에서
        표를 복사해 붙여넣으면 표 모양이 그대로 들어갑니다.
      </p>
    </div>
  );
}
