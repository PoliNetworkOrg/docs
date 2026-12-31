import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`diagrams`},e=`Per la documentazione tecnica si può usare Markdown in combinazione con mermaid.js

- [Come inserire diagrammi Mermaid nel GitHub-flavored Markdown](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams#creating-mermaid-diagrams)
- [Mermaid Class Diagrams](https://mermaid-js.github.io/mermaid/#/classDiagram)

Esempio:

\`\`\`\`markdown
\`\`\`mermaid
classDiagram

class Classe {
  Tipo prop
  metodo(Tipo argomento): Tipo
}

class Tipo
Classe *-- Tipo

class Estensione {
  Tipo altraProp
}

Estensione *-- Tipo
Estensione <|-- Classe
\`\`\`
\`\`\`\`

Risultato:

\`\`\`mermaid
classDiagram

class Classe {
  Tipo prop
  metodo(Tipo argomento): Tipo
}

class Tipo
Classe *-- Tipo

class Estensione {
  Tipo altraProp
}

Estensione *-- Tipo
Estensione <|-- Classe
\`\`\`
`,a={contents:[{heading:void 0,content:`Per la documentazione tecnica si può usare Markdown in combinazione con mermaid.js`},{heading:void 0,content:`Come inserire diagrammi Mermaid nel GitHub-flavored Markdown`},{heading:void 0,content:`Mermaid Class Diagrams`},{heading:void 0,content:`Esempio:`},{heading:void 0,content:`Risultato:`}],headings:[]},o=[];function s(i){let t={a:`a`,code:`code`,li:`li`,p:`p`,pre:`pre`,span:`span`,ul:`ul`,...i.components},{Mermaid:r}=t;return r||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Mermaid`,!0),n.jsxs(n.Fragment,{children:[n.jsx(t.p,{children:`Per la documentazione tecnica si può usare Markdown in combinazione con mermaid.js`}),`
`,n.jsxs(t.ul,{children:[`
`,n.jsx(t.li,{children:n.jsx(t.a,{href:`https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams#creating-mermaid-diagrams`,children:`Come inserire diagrammi Mermaid nel GitHub-flavored Markdown`})}),`
`,n.jsx(t.li,{children:n.jsx(t.a,{href:`https://mermaid-js.github.io/mermaid/#/classDiagram`,children:`Mermaid Class Diagrams`})}),`
`]}),`
`,n.jsx(t.p,{children:`Esempio:`}),`
`,n.jsx(n.Fragment,{children:n.jsx(t.pre,{className:`shiki shiki-themes github-light github-dark`,style:{"--shiki-light":`#24292e`,"--shiki-dark":`#e1e4e8`,"--shiki-light-bg":`#fff`,"--shiki-dark-bg":`#24292e`},tabIndex:`0`,icon:`<svg viewBox="0 0 24 24"><path d="M 6,1 C 4.354992,1 3,2.354992 3,4 v 16 c 0,1.645008 1.354992,3 3,3 h 12 c 1.645008,0 3,-1.354992 3,-3 V 8 7 A 1.0001,1.0001 0 0 0 20.707031,6.2929687 l -5,-5 A 1.0001,1.0001 0 0 0 15,1 h -1 z m 0,2 h 7 v 3 c 0,1.645008 1.354992,3 3,3 h 3 v 11 c 0,0.564129 -0.435871,1 -1,1 H 6 C 5.4358712,21 5,20.564129 5,20 V 4 C 5,3.4358712 5.4358712,3 6,3 Z M 15,3.4140625 18.585937,7 H 16 C 15.435871,7 15,6.5641288 15,6 Z" fill="currentColor" /></svg>`,children:n.jsxs(t.code,{children:[n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:"```mermaid"})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`classDiagram`})}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`class Classe {`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`  Tipo prop`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`  metodo(Tipo argomento): Tipo`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`}`})}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`class Tipo`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`Classe *-- Tipo`})}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`class Estensione {`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`  Tipo altraProp`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`}`})}),`
`,n.jsx(t.span,{className:`line`}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`Estensione *-- Tipo`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:`Estensione <|-- Classe`})}),`
`,n.jsx(t.span,{className:`line`,children:n.jsx(t.span,{style:{"--shiki-light":`#24292E`,"--shiki-dark":`#E1E4E8`},children:"```"})})]})})}),`
`,n.jsx(t.p,{children:`Risultato:`}),`
`,n.jsx(r,{chart:`classDiagram

class Classe {
  Tipo prop
  metodo(Tipo argomento): Tipo
}

class Tipo
Classe *-- Tipo

class Estensione {
  Tipo altraProp
}

Estensione *-- Tipo
Estensione <|-- Classe`})]})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};