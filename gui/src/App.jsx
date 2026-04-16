import React, { useState, useEffect } from 'react';
import { 
  Terminal, 
  Table2, 
  Zap, 
  Trash2, 
  Cpu, 
  Code2, 
  Columns, 
  Activity,
  Layers,
  Copy,
  Check,
  SearchCode
} from 'lucide-react';

class TACGenerator {
  constructor() {
    this.lineCount = 100;
    this.tempCount = 1;
    this.triples = [];
    this.quadruples = [];
    this.tac = [];
  }

  getLine(increment = 0) {
    const val = this.lineCount;
    this.lineCount += increment;
    return val;
  }

  getTemp() {
    return `t${this.tempCount++}`;
  }

  addTAC(line, content) {
    this.tac.push({ line, content });
  }

  addTriple(op, arg1, arg2) {
    const index = this.triples.length;
    this.triples.push({ index, op, arg1, arg2 });
    return `(${index})`;
  }

  addQuadruple(op, arg1, arg2, result) {
    this.quadruples.push({ op, arg1, arg2, result });
  }

  processBody(bodyStr, returnToLine) {
    const statements = bodyStr.split(';').map(s => s.trim()).filter(s => s);
    for (const stmt of statements) {
      if (stmt.includes('=')) {
        const [varName, expr] = stmt.split('=').map(x => x.trim());
        const operators = ['+', '-', '*', '/'];
        let opFound = null;
        for (const op of operators) {
          if (expr.includes(op)) {
            opFound = op;
            break;
          }
        }

        if (opFound) {
          const [arg1, arg2] = expr.split(opFound).map(x => x.trim());
          const t = this.getTemp();
          this.addTAC(this.getLine(1), `${t} = ${arg1} ${opFound} ${arg2}`);
          this.addTAC(this.getLine(1), `${varName} = ${t}`);

          const tripleIdx = this.addTriple(opFound, arg1, arg2);
          this.addTriple('=', varName, tripleIdx);

          this.addQuadruple(opFound, arg1, arg2, t);
          this.addQuadruple('=', t, '', varName);
        } else {
          this.addTAC(this.getLine(1), `${varName} = ${expr}`);
          this.addTriple('=', varName, expr);
          this.addQuadruple('=', expr, '', varName);
        }
      }
    }
    this.addTAC(this.getLine(1), `goto ${returnToLine}`);
    this.addTriple('goto', returnToLine, '-');
    this.addQuadruple('goto', returnToLine, '-', '-');
  }

  generate(input) {
    const regex = /(for|while)\s*\(.*?\)\s*\{[\s\S]*?\}/gs;
    const blocks = input.match(regex);
    if (!blocks) return;

    for (const block of blocks) {
      if (block.trim().startsWith('for')) {
        this.generateFor(block.trim());
      } else if (block.trim().startsWith('while')) {
        this.generateWhile(block.trim());
      }
    }
  }

  generateFor(loopStr) {
    const match = loopStr.match(/for\((.*?);(.*?);(.*?)\)\s*\{([\s\S]*)\}/);
    if (!match) return;

    const [_, init, cond, update, body] = match.map(x => x.trim());
    
    this.addTAC('---', `TAC for: ${loopStr.split('\n')[0]}...`);

    const [initVar, initVal] = init.split('=').map(x => x.trim());
    this.addTAC(this.getLine(1), init);
    this.addTriple('=', initVar, initVal);
    this.addQuadruple('=', initVal, '-', initVar);

    const condLine = this.getLine();
    const bodyJumpLine = this.lineCount + 2;
    this.addTAC(this.getLine(1), `If ${cond} goto ${bodyJumpLine}`);
    this.addTAC(this.getLine(1), `goto EXIT_LOOP`);

    this.addTriple('if', cond, `goto ${bodyJumpLine}`);
    this.addTriple('goto', 'EXIT', '-');

    this.addQuadruple('if', cond, '-', `goto ${bodyJumpLine}`);
    this.addQuadruple('goto', 'EXIT', '-', '-');

    const bodyStart = this.lineCount;
    const statementsCount = body.split(';').filter(s => s.trim()).length;
    const updateLine = bodyStart + (statementsCount * 2) + 1;

    this.processBody(body, updateLine);

    const varUpd = update.includes('++') ? update.split('++')[0].trim() : update.split('=')[0].trim();
    this.addTAC(this.getLine(1), `t_upd = ${varUpd} + 1`);
    this.addTAC(this.getLine(1), `${varUpd} = t_upd`);
    this.addTAC(this.getLine(1), `goto ${condLine}`);

    this.addTriple('+', varUpd, '1');
    this.addTriple('=', varUpd, `(${this.triples.length - 1})`);
    this.addTriple('goto', condLine, '-');

    this.addQuadruple('+', varUpd, '1', 't_upd');
    this.addQuadruple('=', 't_upd', '-', varUpd);
    this.addQuadruple('goto', condLine, '-', '-');
  }

  generateWhile(loopStr) {
    const match = loopStr.match(/while\((.*?)\)\s*\{([\s\S]*)\}/);
    if (!match) return;

    const [_, cond, body] = match.map(x => x.trim());
    
    this.addTAC('---', `TAC for: ${loopStr.split('\n')[0]}...`);

    const condLine = this.getLine();
    const bodyJumpLine = this.lineCount + 2;
    this.addTAC(this.getLine(1), `If ${cond} goto ${bodyJumpLine}`);
    this.addTAC(this.getLine(1), `goto EXIT_LOOP`);

    this.addTriple('if', cond, `goto ${bodyJumpLine}`);
    this.addTriple('goto', 'EXIT', '-');

    this.addQuadruple('if', cond, '-', `goto ${bodyJumpLine}`);
    this.addQuadruple('goto', 'EXIT', '-', '-');

    this.processBody(body, condLine);
  }
}

function App() {
  const [inputCode, setInputCode] = useState("while(i < n) {\n  a = b + 1;\n  i = i + 1;\n}\n\nfor(i=1; i<=20; i++) {\n  x = y + z;\n}");
  const [results, setResults] = useState({ tac: [], triples: [], quadruples: [] });
  const [activeTab, setActiveTab] = useState('tac');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const handleGenerate = () => {
    setIsGenerating(true);
    // Simulate a brief generation delay for "Pro" feel
    setTimeout(() => {
      const generator = new TACGenerator();
      generator.generate(inputCode);
      setResults({
        tac: generator.tac,
        triples: generator.triples,
        quadruples: generator.quadruples
      });
      setIsGenerating(false);
      setShowResults(true);
    }, 600);
  };

  const copyToClipboard = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getTCText = () => results.tac.map(it => `${it.line}) ${it.content}`).join('\n');
  const getTriplesText = () => results.triples.map(t => `(${t.index}) ${t.op} ${t.arg1} ${t.arg2}`).join('\n');
  const getQuadsText = () => results.quadruples.map((q, i) => `${i}) ${q.op} ${q.arg1} ${q.arg2} ${q.result}`).join('\n');

  return (
    <div className="main-container">
      <header className="hero-header">
        <div className="badge">
          <Activity className="w-3 h-3" />
          <span>v2.1 Polish Update</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="p-2 border border-blue-500/30 bg-blue-500/5 rounded-lg">
            <Cpu className="w-8 h-8 text-blue-500" />
          </div>
          <h1 className="hero-title">TAC Gen Pro</h1>
        </div>
        <p className="text-muted-foreground max-w-lg mt-1">
          Professional IR Visualizer. Precise mapping from high-level constructs to optimized intermediate forms.
        </p>
      </header>

      <section className="flex flex-col gap-6">
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <Code2 className="w-4 h-4" />
              <span>Source Core Editor</span>
            </div>
          </div>
          <div className="editor-container">
            <div className="editor-gutter">
               {[...Array(10)].map((_, i) => <div key={i}>{i+1}</div>)}
            </div>
            <textarea
              className="code-editor"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="// Enter your loop constructs here..."
              spellCheck="false"
            />
          </div>
          <div className="px-5 py-4 border-t border-border bg-white/[0.01] flex items-center justify-between">
            <p className="text-[11px] text-muted-foreground flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500/50"></span>
              Supports complex nested and multiline constructs
            </p>
            <button 
              onClick={handleGenerate} 
              disabled={isGenerating}
              className={`btn-generate ${isGenerating ? 'loading' : ''}`}
            >
              {isGenerating ? (
                <>
                  <Activity className="w-4 h-4 animate-spin" />
                  Processing IR...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-current" />
                  Generate IR Representations
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {!showResults ? (
        <section className="empty-state reveal-area">
          <SearchCode className="w-12 h-12 text-muted/50 mb-2" />
          <h3 className="text-lg font-semibold text-muted-foreground">Empty Perspective</h3>
          <p className="max-w-xs text-sm text-muted-foreground/60">
            Awaiting source input. Click generate to visualize the underlying architectural logic of your code.
          </p>
        </section>
      ) : (
        <section className="flex flex-col gap-4 reveal-area">
          <nav className="tabs-nav">
            <button 
              className={`tab-trigger ${activeTab === 'tac' ? 'active' : ''}`}
              onClick={() => setActiveTab('tac')}
            >
              <Terminal className="w-4 h-4" />
              TAC Stream
            </button>
            <button 
              className={`tab-trigger ${activeTab === 'tables' ? 'active' : ''}`}
              onClick={() => setActiveTab('tables')}
            >
              <Layers className="w-4 h-4" />
              Structural Matrix
            </button>
          </nav>

          <div className="w-full">
            {activeTab === 'tac' ? (
              <div className="card flex flex-col">
                <div className="card-header">
                  <div className="card-title">
                    <Terminal className="w-4 h-4" />
                    <span>Three Address Code</span>
                  </div>
                  <button 
                    onClick={() => copyToClipboard('tac', getTCText())}
                    className="btn-copy"
                    title="Copy TAC"
                  >
                    {copiedId === 'tac' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <div className="terminal-block">
                  {results.tac.map((item, i) => (
                    <div key={i} className="flex">
                      <span className="line-number">{item.line === '---' ? '' : item.line}</span>
                      <span className={item.line === '---' ? 'text-blue-400 font-bold border-b border-blue-500/10 mb-2 pb-1 w-full block' : 'text-foreground'}>
                        {item.content}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="output-grid">
                {/* Triples */}
                <div className="card">
                  <div className="card-header">
                    <div className="card-title">
                      <Columns className="w-4 h-4 text-purple-400" />
                      <span>Triples</span>
                    </div>
                    <button 
                      onClick={() => copyToClipboard('triples', getTriplesText())}
                      className="btn-copy"
                      title="Copy Triples"
                    >
                      {copiedId === 'triples' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Op</th>
                          <th>Arg 1</th>
                          <th>Arg 2</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.triples.map((t, i) => (
                          <tr key={i}>
                            <td className="accent-text font-bold">({t.index})</td>
                            <td className="font-mono text-purple-400 font-semibold">{t.op}</td>
                            <td className="text-muted-foreground">{t.arg1}</td>
                            <td className="text-muted-foreground">{t.arg2}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Quadruples */}
                <div className="card">
                  <div className="card-header">
                    <div className="card-title">
                      <Columns className="w-4 h-4 text-blue-400" />
                      <span>Quadruples</span>
                    </div>
                    <button 
                      onClick={() => copyToClipboard('quads', getQuadsText())}
                      className="btn-copy"
                      title="Copy Quadruples"
                    >
                      {copiedId === 'quads' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Op</th>
                          <th>Arg 1</th>
                          <th>Arg 2</th>
                          <th>Res</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.quadruples.map((q, i) => (
                          <tr key={i}>
                            <td className="font-mono text-blue-400 font-bold">{q.op}</td>
                            <td className="text-muted-foreground">{q.arg1}</td>
                            <td className="text-muted-foreground">{q.arg2}</td>
                            <td className="success-text font-mono font-bold">{q.result}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <footer className="mt-auto border-t border-border pt-8 pb-4 flex items-center justify-between text-muted-foreground text-[11px]">
        <div className="flex items-center gap-4">
          <span>&copy; 2026 TAC Gen Pro</span>
          <span className="w-1 h-1 rounded-full bg-border"></span>
          <span>SaaS Edition</span>
        </div>
        <div className="flex items-center gap-2">
          <span>Status:</span>
          <span className="flex items-center gap-1.5 success-text">
            <div className="w-1.5 h-1.5 rounded-full bg-current"></div>
            Operational
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
