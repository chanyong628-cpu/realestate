import sanitizeHtml from "sanitize-html";

// 수동등록 매물설명(자유 서식)을 저장·표시하기 전에 한 번 더 정리한다.
// 허용한 태그와 속성만 남기고 스크립트·이벤트·외부 스타일은 모두 버린다.
const allowedTags = [
  "p", "br", "div", "span", "h1", "h2", "h3", "h4",
  "strong", "b", "em", "i", "u", "s", "strike", "sub", "sup",
  "blockquote", "ul", "ol", "li", "hr", "a", "img",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "colgroup", "col",
];


const options: sanitizeHtml.IOptions = {
  allowedTags,
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height"],
    td: ["colspan", "rowspan", "style"],
    th: ["colspan", "rowspan", "style"],
    col: ["width", "span"],
    table: ["style"],
    p: ["style"],
    div: ["style"],
    span: ["style"],
    h1: ["style"], h2: ["style"], h3: ["style"], h4: ["style"],
    li: ["style"],
  },
  allowedStyles: {
    "*": {
      "text-align": [/^(left|center|right|justify)$/],
      "font-size": [/^\d{1,3}(\.\d+)?(px|pt|em|rem|%)$/],
      "font-weight": [/^(normal|bold|[1-9]00)$/],
      "font-style": [/^(normal|italic)$/],
      "text-decoration": [/^(none|underline|line-through)( (underline|line-through))?$/],
      color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i],
      "background-color": [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i],
      width: [/^\d{1,4}(\.\d+)?(px|%)$/],
      "vertical-align": [/^(top|middle|bottom)$/],
    },
  },
  allowedSchemes: ["https", "http", "mailto", "tel"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer nofollow" },
    }),
  },
  // 엑셀·워드에서 붙여넣을 때 따라오는 빈 태그와 주석은 자동으로 정리된다.
  disallowedTagsMode: "discard",
};


export function sanitizeDescriptionHtml(html: string) {
  return sanitizeHtml(html ?? "", options).trim();
}

export function descriptionHtmlToText(html: string) {
  const spaced = (html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-4]|li|tr|blockquote)>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " ");
  return sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ")
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
