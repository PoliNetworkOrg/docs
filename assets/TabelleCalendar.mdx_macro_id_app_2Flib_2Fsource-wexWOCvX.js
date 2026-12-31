import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`TabelleCalendar`},e=`\`\`\`mermaid
classDiagram

class Day {
  Date  giorno PK
}

class Tipologia{
int id_tipologia PK,	
ENUM name_ 
}

class appartiene{
int giorno FK,
int id_tipologia FK
}

class lesson{
int  id_lesson PK,	
VARCHAR name_,
VARCHAR aula,
TIME orarioInizio,
TIME orarioFine,
VARCHAR professore
}

class Presente{
int giorno FK,
int id_lesson FK
}

class Exam{
int id_exam PK,	
VARCHAR name_,
VARCHAR sede,
int semestre,
VARCHAR docente,
datetime data,
int giorno FK
}

appartiene<|--Day
Tipologia<|--appartiene

Presente<|--Day
lesson<|--Presente

Exam<|--Day


\`\`\`
`,a={contents:[],headings:[]},o=[];function s(i){let{Mermaid:t}=i.components||{};return t||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Mermaid`,!0),n.jsx(t,{chart:`classDiagram

class Day {
  Date  giorno PK
}

class Tipologia{
int id_tipologia PK,	
ENUM name_ 
}

class appartiene{
int giorno FK,
int id_tipologia FK
}

class lesson{
int  id_lesson PK,	
VARCHAR name_,
VARCHAR aula,
TIME orarioInizio,
TIME orarioFine,
VARCHAR professore
}

class Presente{
int giorno FK,
int id_lesson FK
}

class Exam{
int id_exam PK,	
VARCHAR name_,
VARCHAR sede,
int semestre,
VARCHAR docente,
datetime data,
int giorno FK
}

appartiene<|--Day
Tipologia<|--appartiene

Presente<|--Day
lesson<|--Presente

Exam<|--Day`})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};