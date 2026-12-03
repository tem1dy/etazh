UPDATE notifications SET title=replace(title,'HIVE DORM','Этаж'),body=replace(body,'HIVE DORM','Этаж') WHERE instr(title,'HIVE DORM')>0 OR instr(body,'HIVE DORM')>0;
