import {test} from 'node:test';
import assert from 'node:assert/strict';
import {completeTitle,concernTitle} from '../server/demoHygiene.ts';
const cases=[
 ['Right ankle pain starting two days ago after playing padel, scored at 3/10 after resting.','Right ankle pain'],
 ['Mild right knee pain starting two days ago, now 2/10 after rest.','Mild right knee pain'],
 ['Pain in the right ankle following padel...','Right ankle pain'],
 ['Elena reports right knee pain that started...','Right knee pain'],
 ['Sore throat for three days','Sore throat'],
 ['Mild cough starting two days ago','Mild cough'],
 ['Mild persistent right knee pain starting yesterday','Persistent right knee pain'],
 ['Right ankle pain 3/10 after resting','Right ankle pain'],
 ['Right ankle pain two days ago','Right ankle pain'],
 ['Sore throat, present yesterday','Sore throat'],
 ['Mild cough scored at 3/10','Mild cough'],
];
for(const [input,expected] of cases)test('real Concern title boundary: '+input,()=>{assert.equal(completeTitle(input),expected);assert.equal(concernTitle([{group:'Concern',statement:input}],'Old title'),expected);assert.ok(expected.split(' ').length>=2&&expected.split(' ').length<=5);});
test('all requested suffix boundaries stop before their continuation',()=>{for(const suffix of ['that','which','after','with','since','for','from','starting','following','playing','rated','scored','one','two','three','four','five','six','seven','eight','nine','ten','twenty','3'])assert.equal(completeTitle('Right ankle pain '+suffix+' extra words'),'Right ankle pain',suffix);});
test('truncated titles never end on articles, connectors or prepositions',()=>{for(const suffix of ['the','a','an','in','on','to','of','and','or','under','by','over','between'])assert.equal(completeTitle('Right ankle pain '+suffix),'Right ankle pain');});
