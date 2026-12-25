/* Helio's expression engine. Parses a deliberately small math language, never JavaScript.
 * Exponents associate to the right; ! and % bind more tightly than powers. */
(function (root) {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI;
  const unary = { sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log,
    log: Math.log10, log2: Math.log2, exp: Math.exp, round: Math.round,
    floor: Math.floor, ceil: Math.ceil, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh };
  const functions = new Set([...Object.keys(unary), 'sin','cos','tan','asin','acos','atan','min','max','avg','hypot']);
  const constants = new Set(['pi','e','tau','ans','x']);
  class MathInputError extends Error {}
  function fail(message) { throw new MathInputError(message); }
  function finite(n) {
    if (Number.isNaN(n)) fail('Outside the real-number domain.');
    if (!Number.isFinite(n)) fail('Result exceeds the numerical range.');
    return Object.is(n, -0) ? 0 : n;
  }
  function tokenize(source) {
    source = String(source).trim().replaceAll('π','pi').replaceAll('τ','tau').replaceAll('√','sqrt')
      .replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').toLowerCase();
    if (!source) fail('Enter an expression first.');
    if (source.length > 512) fail('Limit expressions to 512 characters.');
    const out = [];
    for (let p=0; p < source.length;) {
      if (/\s/.test(source[p])) { p++; continue; }
      const tail = source.slice(p);
      const num = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/.exec(tail);
      const word = /^[a-z]+[0-9]*/.exec(tail);
      if (num) { out.push({type:'n',value:finite(Number(num[0]))}); p+=num[0].length; }
      else if (word) { out.push({type:'id',value:word[0]}); p+=word[0].length; }
      else if ('+-*/^!%(),'.includes(source[p])) out.push({type:source[p++]});
      else fail('Unsupported character at position ' + (p+1) + '.');
      if (out.length > 220) fail('This expression is too long.');
    }
    return [...out,{type:'end'}];
  }
  function compile(source) {
    const tokens = tokenize(source); let pos = 0;
    const peek = () => tokens[pos].type;
    const eat = type => { if (peek()!==type) fail(type===')'?'Missing closing parenthesis.':'Expected '+type+'.'); return tokens[pos++]; };
    function parse(minBinding=0, depth=0) {
      if(depth>50) fail('Too many nested operations.');
      const t=tokens[pos++]; let node;
      if(t.type==='n') node={kind:'n',value:t.value};
      else if(t.type==='+'||t.type==='-') node={kind:'unary',op:t.type,arg:parse(30,depth+1)};
      else if(t.type==='(') { node=parse(0,depth+1); eat(')'); }
      else if(t.type==='id') {
        if(constants.has(t.value)) node={kind:'name',name:t.value};
        else if(functions.has(t.value)) {
          if(peek()!=='(') fail(t.value+' needs parentheses.');
          eat('('); const args=[parse(0,depth+1)];
          while(peek()===','){eat(',');args.push(parse(0,depth+1));}
          eat(')'); node={kind:'fn',name:t.value,args};
        } else fail('Unknown name: '+t.value+'.');
      } else fail('Expected a number, function or parenthesis.');
      while(true) {
        const op=peek();
        if(op==='!'||op==='%') { if(50<minBinding) break; pos++; node={kind:'post',op,arg:node}; continue; }
        const implicit = op==='('||op==='id'||(op==='n'&&tokens[pos-1].type===')');
        const real=implicit?'*':op, bp=({'+':10,'-':10,'*':20,'/':20,'^':40})[real];
        if(bp===undefined||bp<minBinding) break;
        if(!implicit) pos++;
        node={kind:'bin',op:real,left:node,right:parse(real==='^'?bp:bp+1,depth+1)};
      }
      return node;
    }
    const tree=parse(); if(peek()!=='end') fail('Unexpected input. Check operators and parentheses.');
    return (context={})=>{
      const deg=context.angle!=='RAD', angleFactor=deg?PI/180:1;
      function walk(n){
        if(n.kind==='n') return n.value;
        if(n.kind==='name'){
          if(n.name==='x'&&!Number.isFinite(context.x)) fail('Use x in the Graph workspace.');
          return ({pi:PI,e:Math.E,tau:TAU,ans:context.ans??0,x:context.x})[n.name];
        }
        if(n.kind==='bin'){
          const a=walk(n.left), b=walk(n.right);
          if(n.op==='/'&&b===0) fail('Cannot divide by zero.');
          return finite(n.op==='+'?a+b:n.op==='-'?a-b:n.op==='*'?a*b:n.op==='/'?a/b:a**b);
        }
        if(n.kind==='unary') return (n.op==='-'?-1:1)*walk(n.arg);
        if(n.kind==='post'){
          const a=walk(n.arg); if(n.op==='%') return a/100;
          if(!Number.isInteger(a)||a<0||a>170) fail('Factorial needs a whole number from 0 to 170.');
          let product=1;for(let i=2;i<=a;i++)product*=i;return product;
        }
        const args=n.args.map(walk), a=args[0];
        if(['min','max','avg','hypot'].includes(n.name)){
          if(args.length<2)fail(n.name+' needs at least two values.');
          return finite(n.name==='avg'?args.reduce((s,v)=>s+v/args.length,0):Math[n.name](...args));
        }
        if(args.length!==1)fail(n.name+' takes one value.');
        if(n.name in unary) return finite(unary[n.name](a));
        if(n.name==='tan'&&Math.abs(Math.cos(a*angleFactor))<1e-14) fail('Tangent is undefined at this angle.');
        if(['sin','cos','tan'].includes(n.name))return finite(Math[n.name](a*angleFactor));
        return finite(Math[n.name](a)/angleFactor);
      }
      return finite(walk(tree));
    };
  }
  const evaluate=(s,c)=>compile(s)(c);
  const format=n=>{
    n=finite(n); if(n===0)return '0';
    return Number(n.toPrecision(13)).toString();
  };
  const units={
    Length:{m:1,km:1000,cm:0.01,mm:0.001,'µm':1e-6,in:0.0254,ft:0.3048,yd:0.9144,mi:1609.344},
    Mass:{kg:1,g:0.001,mg:1e-6,t:1000,lb:0.45359237,oz:0.028349523125},
    Time:{s:1,ms:0.001,min:60,h:3600,day:86400,week:604800},
    Temperature:{'°C':1,'°F':1,K:1},
    Area:{'m²':1,'km²':1e6,'cm²':1e-4,'ft²':0.09290304,acre:4046.8564224,ha:10000},
    Volume:{L:1,mL:0.001,'m³':1000,'US gal':3.785411784,'US fl oz':0.0295735295625},
    Speed:{'m/s':1,'km/h':1/3.6,mph:0.44704,knot:1852/3600},
    Data:{B:1,bit:0.125,kB:1000,MB:1e6,GB:1e9,KiB:1024,MiB:1048576,GiB:1073741824},
    Energy:{J:1,kJ:1000,Wh:3600,kWh:3600000,kcal:4184},
    Angle:{deg:1,rad:180/PI,turn:360}
  };
  function convert(n,kind,from,to){
    finite(n); if(!Object.hasOwn(units,kind)||![from,to].every(k=>Object.hasOwn(units[kind],k)))fail('Choose valid units.');
    if(kind==='Temperature'){
      const c=from==='°F'?(n-32)*5/9:from==='K'?n-273.15:n;
      if(c < -273.1500000001)fail('Temperature is below absolute zero.');
      return finite(to==='°F'?c*9/5+32:to==='K'?c+273.15:c);
    }
    return finite(n*units[kind][from]/units[kind][to]);
  }
  function bases(input,radix){
    const text=String(input).trim().toUpperCase(), chars='0123456789ABCDEF';
    if(![2,8,10,16].includes(radix)) fail('Invalid base.');
    if(!/^[+-]?[A-F0-9]+$/.test(text)||text.length>160)fail('Enter a signed integer, up to 160 characters.');
    let v=0n;
    for(const digit of text.replace(/^[+-]/,'')){
      const k=chars.indexOf(digit);if(k<0||k>=radix)fail('Digit '+digit+' is not valid in base '+radix+'.');
      v=v*BigInt(radix)+BigInt(k);
    }
    if(text[0]==='-')v=-v;
    return Object.fromEntries([2,8,10,16].map(r=>[r,v.toString(r).toUpperCase()]));
  }
  const api={compile,evaluate,format,units,convert,bases};
  root.HelioMath=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(globalThis);