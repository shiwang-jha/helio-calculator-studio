'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const M=require('../math.js');
const close=(actual,want)=>assert.ok(Math.abs(actual-want)<=1e-11*Math.max(1,Math.abs(want)),actual+' != '+want);
const examples=[
 ['2+3*4',14],['(2+3)*4',20],['2^3^2',512],['-2^2',-4],['(-2)^2',4],['2^-3',0.125],['-2^-2',-.25],['2/-4',-.5],['5!-3!',114],
 ['0!',1],['3!!',720],['5!%',1.2],['80*15%',12],['200+10%',200.1],['2(3+4)^2',98],['(1+2)(2+3)',15],['2π',2*Math.PI],['3sqrt(4)',6],
 ['1.2e-3 + 2E3',2000.0012],['.5+.25',.75],['1.+2.',3],['sin(30)',.5],['cos(180)',-1],['sin(pi/2)',1,{angle:'RAD'}],['acos(0)',90],
 ['sqrt(9)+cbrt(-8)',1],['ln(e)',1],['log(1000)',3],['log2(16)',4],['abs(-3)+round(1.6)',5],['exp(0)',1],['floor(2.9)+ceil(1.1)',4],
 ['min(2,3,-8)',-8],['max(-2,0)',0],['avg(3,4,8)',5],['hypot(3,4)',5],['ans+1',8,{ans:7}],['x^2-3',13,{x:4}],['2×3−4÷2',4]
];
for(const [source,want,context] of examples)test(source,()=>close(M.evaluate(source,context),want));
for(const source of ['', '1/0','0/0','sqrt(-1)','acos(2)','tan(90)','171!','(-2)!','1.1!','(1+2','3+)','3,4','2 3','1.2.3','sin 2','avg(1)','sqrt(2,3)','min()','foo(5)','Math.sin(3)','constructor','2; alert(0)','1e309','x+1','('.repeat(60)+'2'+')'.repeat(60),'9'.repeat(513)]){
  test('reject '+source.slice(0,28),()=>assert.throws(()=>M.evaluate(source),Error));
}
for(const [n,f,a,b,out] of [[1,'Length','mi','km',1.609344],[100,'Temperature','°C','°F',212],[-40,'Temperature','°F','°C',-40],[273.15,'Temperature','K','°C',0],[1,'Area','acre','m²',4046.8564224],[1,'Data','MiB','kB',1048.576],[36,'Speed','km/h','m/s',10],[1,'Energy','kWh','J',3600000],[1,'Angle','turn','rad',Math.PI*2],[1,'Volume','US gal','L',3.785411784],[1,'Mass','lb','kg',.45359237],[1,'Time','day','h',24]]){
  test([f,a,b].join(' '),()=>{close(M.convert(n,f,a,b),out);close(M.convert(out,f,b,a),n);});
}
test('absolute zero limit',()=>assert.throws(()=>M.convert(-1,'Temperature','K','°F')));
test('base conversion preserves >53-bit integers',()=>assert.equal(M.bases('FFFFFFFFFFFFFFFF',16)[10],'18446744073709551615'));
test('negative integer',()=>assert.equal(M.bases('-101',2)[16],'-5'));
for(const [s,b] of [['2',2],['XYZ',16],['',10],['0xff',16],['3.4',10],['A'.repeat(161),16]])test('invalid base input '+s.slice(0,12),()=>assert.throws(()=>M.bases(s,b)));
test('reusable function',()=>{const f=M.compile('x^2');[2,3,-6].forEach(x=>assert.equal(f({x}),x*x));});
test('present floating results legibly',()=>assert.equal(M.format(M.evaluate('0.1+0.2')),'0.3'));
