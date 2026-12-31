import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`TabellaGroups`},e=`\`\`\`mermaid
classDiagram

class Gruppo {
  String class
  ENUM office
  int primary key id
  ENUM degree
  ENUM school
  String id_link
  ENUM language
  char type
  String year
  ENUM platform
  int permanent_id 
  datetime LastUpdateInviteLinkTime
  ENUM Linkfunzionante
}

class office{
  <<enumeration>>
  Bovisa
  Como
  Cremona
  Lecco
  Leonardo
}

class degree{
  <<enumeration>>
  LT
  LM
  LM
}

class school{
  <<enumeration>>
  ICAT
  DES
  3I
  ICAT+3I
  AUIC
}

class language{
  <<enumeration>>
  ITA
  ENG
}

class type{
  <<enumeration>>
  S
  C
  E
}

class platform{
  <<enumeration>>
  WA
  TG
  FB
}

class Linkfunzionante{
  <<enumeration>>
  Y
  N
}
\`\`\`
`,a={contents:[],headings:[]},o=[];function s(i){let{Mermaid:t}=i.components||{};return t||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Mermaid`,!0),n.jsx(t,{chart:`classDiagram

class Gruppo {
  String class
  ENUM office
  int primary key id
  ENUM degree
  ENUM school
  String id_link
  ENUM language
  char type
  String year
  ENUM platform
  int permanent_id 
  datetime LastUpdateInviteLinkTime
  ENUM Linkfunzionante
}

class office{
  <<enumeration>>
  Bovisa
  Como
  Cremona
  Lecco
  Leonardo
}

class degree{
  <<enumeration>>
  LT
  LM
  LM
}

class school{
  <<enumeration>>
  ICAT
  DES
  3I
  ICAT+3I
  AUIC
}

class language{
  <<enumeration>>
  ITA
  ENG
}

class type{
  <<enumeration>>
  S
  C
  E
}

class platform{
  <<enumeration>>
  WA
  TG
  FB
}

class Linkfunzionante{
  <<enumeration>>
  Y
  N
}`})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};