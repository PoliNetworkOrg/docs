import{i}from"./rolldown-runtime-9C0vUP4u.js";import{t}from"./jsx-runtime-B8Auo21N.js";var n=i(t()),r={title:`TabelleArticle`},e=`\`\`\`mermaid
classDiagram

class Article {
  int primary key id_article
  String title
  String subtitle
  String content
  Datetime publishTime
  Datetime targetTime
  String music
  FK id_media
  int replace_id
  bool notify
}

class hashtag{
  int primary key id_hashtag
  String text
}

class territorial{
  int primary key id_territorial
  String name
}

class media{
  int primary key id_media
}


class link_{
  int primary key id_link
  String link
  FK id_media
}

class point{
  int primary key id_point
  float latitude
  float longitude
}

class location{
  int primary key id_location
  String name
  String link
  FK id_point  
}

class author{
  int primary key id_author
  String name
  String link
}

class source{
  int primary key id_source
  String name
  String link
}

class scritto{
  FK id_author
  FK id_article
}

class su{
  FK id_territorial
  FK id_article
}

class prende{
  FK id_source
  FK id_article
}

class where{
  FK id_location
  FK id_article
}

class tag{
  FK id_hashtag
  FK id_article
}

prende <|--Article
source <|--prende

su <|--Article
territorial<|--su

tag <|--Article
hashtag<|--tag

scritto <|--Article
author<|--scritto

where <|--Article
location<|--where
point <|--location

media <|--Article
link_<|--media



\`\`\`
`,a={contents:[],headings:[]},o=[];function s(i){let{Mermaid:t}=i.components||{};return t||function(i,t){throw Error("Expected component `"+i+"` to be defined: you likely forgot to import, pass, or provide it.")}(`Mermaid`,!0),n.jsx(t,{chart:`classDiagram

class Article {
  int primary key id_article
  String title
  String subtitle
  String content
  Datetime publishTime
  Datetime targetTime
  String music
  FK id_media
  int replace_id
  bool notify
}

class hashtag{
  int primary key id_hashtag
  String text
}

class territorial{
  int primary key id_territorial
  String name
}

class media{
  int primary key id_media
}


class link_{
  int primary key id_link
  String link
  FK id_media
}

class point{
  int primary key id_point
  float latitude
  float longitude
}

class location{
  int primary key id_location
  String name
  String link
  FK id_point  
}

class author{
  int primary key id_author
  String name
  String link
}

class source{
  int primary key id_source
  String name
  String link
}

class scritto{
  FK id_author
  FK id_article
}

class su{
  FK id_territorial
  FK id_article
}

class prende{
  FK id_source
  FK id_article
}

class where{
  FK id_location
  FK id_article
}

class tag{
  FK id_hashtag
  FK id_article
}

prende <|--Article
source <|--prende

su <|--Article
territorial<|--su

tag <|--Article
hashtag<|--tag

scritto <|--Article
author<|--scritto

where <|--Article
location<|--where
point <|--location

media <|--Article
link_<|--media`})}function c(i={}){let{wrapper:t}=i.components||{};return t?n.jsx(t,{...i,children:n.jsx(s,{...i})}):s(i)}export{e as _markdown,c as default,r as frontmatter,a as structuredData,o as toc};