// How each season looks: ground, sky, foliage and interface colours. Five tones per ground, darkest first.
// Southern Louisiana: green springs with wild iris, deep summers, gold marsh in autumn, and winters of
// straw, russet cypress and mist rather than snow.
const common={
 mud:'7b5544 8e6650 a2785c b58c6a c7a17d',sand:'cfae7c dabd8a e5cb9a edd8ac f5e5c2',developed:'cdb294 d9c0a1 e3cdb0 ecdabf f4e6d0',
 data:'6f6d8c 7d7b9a 8c8aa8 9c9ab6 adabc4',litter:'8a5a3a a06a40 b57c48 c98f54 dba468'
};
export const LOOKS=[
 {name:'spring',ground:{...common,water:'3d95a6 53adb5 6fc3c2 94d7cc c2eadb',marsh:'5d9142 74a846 8fbe4e aed05a cde070',forest:'3e6f49 4b804c 5d914f 74a556 8fb860',
   meadow:'86b956 9bc862 b1d571 c8e186 deec9f',levee:'55873f 659749 78a852 8db85d a4c76b'},
  moss:'4a8a5a 5c9c60 72ae68 8bc073 a6d082',foam:'f1fbee',bank:'5a5a48',sky:'fde9d0 fadbc4 f5cabd',far:'a9c9b4',
  foliage:[['2f6348','41794d','5c9352','80b05c','aecb6c'],['2f6a5c','43826a','5f9c77','86b988','b5d49c'],['a34f7c','c0658f','d981a2','eca2b6','f9c9cd']],
  sprite:{olive:'#8fbe4e',moss:'#5d9142',deep:'#33644a',straw:'#cde070',tip:'#d9ea8c',gold2:'#b06bd0',reed:'#b9a77a',reedHead:'#8a4fa8',reedLight:'#b878cf',
   bank:'#6ea34b',bankLight:'#97c463',bankDark:'#4b7c40',glass:'#6fb0c0',glint:'#d4f0ee'},
  ui:{sky:'#fde9d0',ink:'#43304f',soft:'#715a6d',rule:'#d9a99a',pale:'#fffaf0',threat:'#b3302f',hover:'#fff5e2'}},
 {name:'summer',ground:{...common,water:'2388a6 389fb5 55b7c1 80cfc9 b8e8d6',marsh:'458c40 5aa342 78b848 9bcb50 c3dc5e',forest:'285f49 33724d 43864f 5a9b54 79b05b',
   meadow:'6fae4c 85bf55 9dce62 b7db76 d2e78f',levee:'43803f 539147 66a24f 7db359 97c366'},
  moss:'2f7f58 41935d 58a763 74ba6b 94cb77',foam:'effcf2',bank:'40564a',sky:'d3f1ea bfe8e6 a9dce0',far:'8fc3b3',
  foliage:[['1f5444','2e6b49','458550','6ca257','9dc063'],['1f5c57','307562','4b9070','74ae80','a8cc92'],['2f6b3d','4a8843','6fa64a','9bc455','cddf6a']],
  sprite:{olive:'#78b848',moss:'#458c40',deep:'#235844',straw:'#c3dc5e',tip:'#cfe67a',gold2:'#ffd23f',reed:'#a8a765',reedHead:'#8c5a3c',reedLight:'#b87a4c',
   bank:'#5d9c49',bankLight:'#88bd5c',bankDark:'#3c753f',glass:'#62aac2',glint:'#d4f0ee'},
  ui:{sky:'#d3f1ea',ink:'#2c3558',soft:'#4d6270',rule:'#83bdb8',pale:'#fbfff2',threat:'#b3302f',hover:'#e8faf2'}},
 {name:'autumn',ground:{...common,water:'37809a 4d9aab 6bb2b8 95c9c4 cae2d0',marsh:'bd6f2e d1892f e2a33a f0bd4a fad76c',forest:'75553c 8b673e a37a42 bc9149 d3aa56',
   meadow:'c29a46 d2ad53 e0c064 ecd27b f6e399',levee:'9a7a3c ad8d44 c0a04f d1b45e e0c873'},
  moss:'8a8a3c 9f9c44 b4ae4f c8c05e dbd273',foam:'fff6de',bank:'6b4638',sky:'ffe2b4 fdd09f f8bb8d',far:'d9a583',
  foliage:[['8c3b2c','b04f2d','d16d32','e9913f','f8b95a'],['94562a','b87230','d6913a','ecb24a','fad36b'],['5f6a3a','7c8440','9c9f4a','bfba58','ded370']],
  sprite:{olive:'#d1892f',moss:'#9a6a2e',deep:'#6b4a30',straw:'#fad76c',tip:'#f3cb70',gold2:'#ff8f3c',reed:'#c79a5e',reedHead:'#8c3f4d',reedLight:'#b85c5c',
   bank:'#b5923f',bankLight:'#dcb955',bankDark:'#876a35',glass:'#ffd56b',glint:'#fff3b8'},
  ui:{sky:'#ffe2b4',ink:'#4b2c3d',soft:'#7a5149',rule:'#dda06d',pale:'#fff8e6',threat:'#ae2b2b',hover:'#fff0d2'}},
 {name:'winter',ground:{...common,water:'4c78a3 648fb4 84aac6 abc6d6 d6e5e8',marsh:'a8835c bf9a6b d3b27d e3c894 f1ddb0',forest:'57696b 68807c 7f9589 9aab98 b7c0a8',
   meadow:'b3a577 c3b688 d2c69a dfd5ae ebe3c5',levee:'8c9668 9ca575 adb484 bec396 d0d2aa'},
  moss:'6c8a78 7f9c86 95ae96 adbfa7 c6d0ba',foam:'f7fbff',bank:'5b5266',sky:'e5e2f5 d5d4ee c4c6e6',far:'aab0cf',
  foliage:[['7d4238','9c5840','ba724a','d39159','e6b475'],['3d6365','507b76','6b9487','8fae9c','b8c9b2'],['6e5560','8a6b70','a58482','c0a198','d9c2b3']],
  sprite:{olive:'#bf9a6b',moss:'#8f7558',deep:'#665a55',straw:'#f1ddb0',tip:'#eeddb4',gold2:'#fff0c4',reed:'#c4ab8c',reedHead:'#7d4f6b',reedLight:'#a5728c',
   bank:'#9aa372',bankLight:'#c1c694',bankDark:'#737c5a',glass:'#ffcf5c',glint:'#fff0b0'},
  ui:{sky:'#e5e2f5',ink:'#362d52',soft:'#5e577a',rule:'#aaa5cf',pale:'#fffdf8',threat:'#ab2a3c',hover:'#f3f0fc'}}
];
