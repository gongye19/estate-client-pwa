// Narrow Node 25 builtin surface used by the collector; project still has Node 20 types.
declare module "node:sqlite" {
  export class DatabaseSync {
    constructor(path:string,options?:{readOnly?:boolean});
    exec(sql:string):void;
    close():void;
    prepare(sql:string):{
      run(...params:(string|number|null)[]):{changes:number};
      get(...params:(string|number|null)[]):Record<string,string|number|null>|undefined;
      all(...params:(string|number|null)[]):Record<string,string|number|null>[];
    };
  }
}
