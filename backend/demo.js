import {randomUUID} from 'node:crypto';
const addMonths=(month,offset)=>{const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+offset,1)).toISOString().slice(0,7)};
export function createDemo(db,month) {
  db.exec('BEGIN IMMEDIATE');
  try {
    // Demo accounts are isolated and removed after one day.
    db.prepare("DELETE FROM users WHERE demo=1 AND created_at < datetime('now','-1 day')").run();
    const id=Number(db.prepare("INSERT INTO users(name,email,password_hash,demo) VALUES(?,?,?,1)").run('Demo user',randomUUID()+'@demo.invalid','!').lastInsertRowid);
    const insert=db.prepare('INSERT INTO transactions(user_id,type,description,category,amount_paise,date) VALUES(?,?,?,?,?,?)');
    const rows=[
      ['income','Monthly salary','Salary',58000,1],['income','Freelance design','Freelance',8500,6],
      ['expense','Monthly rent','Housing',15000,2],['expense','Grocery shopping','Food & dining',3250,4],
      ['expense','Metro pass','Transport',1200,5],['expense','Electricity bill','Bills & utilities',1850,7],
      ['expense','New headphones','Shopping',2600,8],['expense','Dinner with friends','Food & dining',1450,10],
      ['expense','Movie tickets','Entertainment',650,12],['expense','Pharmacy','Health',450,14],
      ['expense','Internet bill','Bills & utilities',899,15],['expense','Online course','Education',1999,16],
    ];
    for(let i=-5;i<=0;i++){
      const m=addMonths(month,i);
      for (const [type,name,category,amount,day] of rows) {
        const factor=i===0?1: type==='income'?[.91,1.02,.95,1.06,.96][i+5]:[.81,1.14,1.03,.92,1.17][i+5];
        insert.run(id,type,name,category,Math.round(amount*factor*100),m+'-'+String(day).padStart(2,'0'));
      }
      db.prepare('INSERT INTO budgets(user_id,month,amount_paise) VALUES(?,?,?)').run(id,m,4500000);
    }
    db.exec('COMMIT');
    return {id,name:'Demo user',email:null,demo:1};
  }catch(e){db.exec('ROLLBACK');throw e;}
}
