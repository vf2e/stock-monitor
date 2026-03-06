export namespace main {
	
	export class ConfigItem {
	    code: string;
	    cost: number;
	    qty: number;
	
	    static createFrom(source: any = {}) {
	        return new ConfigItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.code = source["code"];
	        this.cost = source["cost"];
	        this.qty = source["qty"];
	    }
	}

}

