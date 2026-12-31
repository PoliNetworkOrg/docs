import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`articles`},e=`\`\`\`mermaid
classDiagram

Article *-- Author
Article *-- Position
Article *-- Point
Article *-- Territorial
Article *-- Collection

class Article {
  int id
  String title
  String? subtitle
  String text //html
  Author[] authors
  String[]? sources
  Position[]? positions
  String[]? hashtag
  Territorial[]? territorials
  DateTime publishTime
  DateTime? targetTime
  String[]? music
  String[]? photos
  Collection? collection
}

class Author {
  int id
  String name
  String? link
}

class Position {
   Point point
   string name
}

class Point {
   decimal x
   decimal y
}

class Territorial {
   int id
   String name
}

class Collection {
	int id
	String name
	String? link
}
\`\`\`
`,a={contents:[],headings:[]},o=[];function s(i){let{Mermaid:t}=i.components||{};return t||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Mermaid`,!0),n.jsx(t,{chart:`classDiagram

Article *-- Author
Article *-- Position
Article *-- Point
Article *-- Territorial
Article *-- Collection

class Article {
  int id
  String title
  String? subtitle
  String text //html
  Author[] authors
  String[]? sources
  Position[]? positions
  String[]? hashtag
  Territorial[]? territorials
  DateTime publishTime
  DateTime? targetTime
  String[]? music
  String[]? photos
  Collection? collection
}

class Author {
  int id
  String name
  String? link
}

class Position {
   Point point
   string name
}

class Point {
   decimal x
   decimal y
}

class Territorial {
   int id
   String name
}

class Collection {
	int id
	String name
	String? link
}`})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};