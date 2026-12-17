/**
 * 编码类课程（coding-agent 与 agent-harness）共用的沙箱平台底座：
 * 虚拟文件系统与 path、项目测试运行器（支持 only 与 files）、模拟 shell、模拟用户 confirm，
 * 以及把基础工具（ls / read / grep / write / edit / bash）绑定到指定 fs 的工厂 createTools(fs)。
 *
 * 在 GUEST_RUNTIME 之后、具体课程运行时之前求值，挂载 globalThis.__createCodingPlatform(config)。
 * 不直接读取任何语言包分区：文本查找 t、关键词正则查找 kw 和项目根目录 cwd 均由课程运行时传入。
 * 以源码字符串注入 QuickJS 沙箱，所以这里不能出现反引号和美元符加花括号。
 */
export const SHARED_CODING_RUNTIME = String.raw`
(function () {
  var kit = globalThis.__lessonKit;
  var clone = kit.clone;
  var opStep = function (name, args) { return kit.toolStep(name, args); };

  function defaultT(key, vars, fallback) {
    var s = fallback == null ? String(key) : String(fallback);
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
  }

  function defaultKw(key, zhRe) {
    return {
      test: function (s) { return zhRe ? zhRe.test(String(s || '')) : false; },
      match: function (s) { return zhRe ? String(s || '').match(zhRe) : null; }
    };
  }

  globalThis.__createCodingPlatform = function (config) {
    var cfg = config || {};
    var CWD = cfg.cwd;
    if (!CWD) throw new Error('__createCodingPlatform requires cwd');
    var T = cfg.t || defaultT;
    var KW = cfg.kw || defaultKw;
    var initialList = cfg.initialFiles || [];
    var buildLines = cfg.buildLines || [];
    var serverSpecial = cfg.serverSpecial || '今日特价：';
    var serverStarted = cfg.serverStarted || '服务已启动：http://localhost:';

    // ---------------- 路径与虚拟文件系统 ----------------
    var files = {}, dirs = {}, order = [], initialFiles = {};
    var norm = function (p) {
      var parts = [], segs = String(p).split('/');
      for (var i = 0; i < segs.length; i++) {
        var s = segs[i];
        if (s === '' || s === '.') continue;
        if (s === '..') parts.pop(); else parts.push(s);
      }
      return '/' + parts.join('/');
    };
    var parentOf = function (p) { var i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); };
    var nameOf = function (p) { return p.slice(p.lastIndexOf('/') + 1); };
    var projectName = cfg.projectName || nameOf(CWD) || 'project';
    var abs = function (p, baseDir) {
      p = String(p);
      if (p === '~' || p.indexOf('~/') === 0) p = '/home/me' + p.slice(1);
      return norm(p.charAt(0) === '/' ? p : (baseDir || CWD) + '/' + p);
    };
    var addDir = function (d) { if (d !== '/' && !dirs[d]) { addDir(parentOf(d)); dirs[d] = true; order.push(d); } };
    var addFile = function (p, content) { addDir(parentOf(p)); if (!(p in files)) order.push(p); files[p] = String(content); };
    var nodeError = function (code, msg, p) { var e = new Error(code + ': ' + msg + ", '" + p + "'"); e.code = code; e.path = p; return e; };
    var childrenOf = function (d) { return order.filter(function (p) { return p !== d && parentOf(p) === d && (p in files || dirs[p]); }); };

    var jobs = [], nextPid = 4120, lastPid = null;
    var ahead = 2;
    var history = [];
    var confirmAnswer = false, confirmAsked = [];

    function resetFs(hidden) {
      files = {}; dirs = { '/': true }; order = []; jobs = []; lastPid = null; ahead = 2;
      addDir('/tmp');
      initialList.forEach(function (f) { if (!hidden || hidden.indexOf(f[0]) < 0) addFile(f[0], f[1]); });
      initialFiles = clone(files);
    }

    function snapshot(step, a) { if (/\.jsonl$/.test(a) && a in files) step.file = { path: a, content: files[a] }; }
    function readText(p, baseDir) {
      var a = abs(p, baseDir);
      if (dirs[a]) throw nodeError('EISDIR', 'illegal operation on a directory, read', p);
      if (!(a in files)) throw nodeError('ENOENT', 'no such file or directory, open', p);
      return files[a];
    }

    function removePath(a, options, shown) {
      if (a in files) { delete files[a]; return; }
      if (!dirs[a]) { if (options.force) return; throw nodeError('ENOENT', 'no such file or directory, rm', shown); }
      if (!options.recursive) throw nodeError('EISDIR', 'is a directory, rm', shown);
      order.filter(function (x) { return x === a || x.indexOf(a + '/') === 0; }).forEach(function (x) { delete files[x]; delete dirs[x]; });
    }

    var fs = {
      readFileSync: function (p) {
        var step = opStep('fs.readFileSync', { path: p });
        try {
          var text = readText(p);
          var lines = text.replace(/\n$/, '').split('\n').length;
          step.result = text ? T('fsReadResult', { lines: lines, chars: text.length }, lines + ' 行，' + text.length + ' 个字符') : T('fsEmptyFile', null, '空文件');
          snapshot(step, abs(p));
          return text;
        } catch (err) { step.error = err.message; throw err; }
      },
      writeFileSync: function (p, data) {
        var a = abs(p), step = opStep('fs.writeFileSync', { path: p });
        if (dirs[a]) { step.error = 'EISDIR'; throw nodeError('EISDIR', 'illegal operation on a directory, open', p); }
        if (!dirs[parentOf(a)]) { step.error = T('fsNoParent', null, 'ENOENT：上级目录不存在'); throw nodeError('ENOENT', 'no such file or directory, open', p); }
        addFile(a, String(data));
        step.result = T('fsWriteResult', { chars: String(data).length }, String(data).length + ' 个字符');
        snapshot(step, a);
      },
      appendFileSync: function (p, data) {
        var a = abs(p), step = opStep('fs.appendFileSync', { path: p });
        if (!dirs[parentOf(a)]) { step.error = T('fsNoParent', null, 'ENOENT：上级目录不存在'); throw nodeError('ENOENT', 'no such file or directory, open', p); }
        addFile(a, (files[a] || '') + String(data));
        step.result = T('fsAppendResult', { chars: String(data).length }, '追加 ' + String(data).length + ' 个字符');
        snapshot(step, a);
      },
      existsSync: function (p) { var a = abs(p); return a in files || !!dirs[a]; },
      readdirSync: function (p) {
        var a = abs(p);
        if (a in files) throw nodeError('ENOTDIR', 'not a directory, scandir', p);
        if (!dirs[a]) throw nodeError('ENOENT', 'no such file or directory, scandir', p);
        return childrenOf(a).map(nameOf);
      },
      statSync: function (p) {
        var a = abs(p);
        if (!(a in files) && !dirs[a]) throw nodeError('ENOENT', 'no such file or directory, stat', p);
        var isDir = !!dirs[a];
        return { isDirectory: function () { return isDir; }, isFile: function () { return !isDir; }, size: isDir ? 0 : files[a].length };
      },
      mkdirSync: function (p, options) {
        var a = abs(p);
        if (dirs[a]) { if (options && options.recursive) return; throw nodeError('EEXIST', 'file already exists, mkdir', p); }
        if (!(options && options.recursive) && !dirs[parentOf(a)]) throw nodeError('ENOENT', 'no such file or directory, mkdir', p);
        opStep('fs.mkdirSync', { path: p }).result = 'ok';
        addDir(a);
      },
      rmSync: function (p, options) { removePath(abs(p), options || {}, p); }
    };

    var path = {
      sep: '/',
      isAbsolute: function (p) { return String(p).charAt(0) === '/'; },
      join: function () { var s = Array.prototype.join.call(arguments, '/'), n = norm(s); return s.charAt(0) === '/' ? n : (n.slice(1) || '.'); },
      resolve: function () {
        var r = CWD;
        for (var i = 0; i < arguments.length; i++) { var s = String(arguments[i]); r = s.charAt(0) === '/' ? s : r + '/' + s; }
        return norm(r);
      },
      dirname: function (p) { p = String(p); var i = p.lastIndexOf('/'); return i < 0 ? '.' : i === 0 ? '/' : p.slice(0, i); },
      basename: function (p) { p = String(p).replace(/\/+$/, ''); return p.slice(p.lastIndexOf('/') + 1); },
      relative: function (from, to) {
        var a = norm(path.resolve(from)).split('/').filter(Boolean), b = norm(path.resolve(to)).split('/').filter(Boolean);
        var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
        return a.slice(i).map(function () { return '..'; }).concat(b.slice(i)).join('/');
      }
    };
    if (cfg.setProcessCwd !== false) globalThis.process.cwd = function () { return CWD; };

    // ---------------- 项目测试：在沙箱里真的执行 test/*.test.js ----------------
    function show(v) { return typeof v === 'string' ? JSON.stringify(v) : String(v); }
    function AssertionError(message) { var e = new Error(message); e.name = 'AssertionError'; return e; }
    var assertModule = {
      strictEqual: function (a, b, msg) { if (a !== b) throw AssertionError(msg || ('Expected values to be strictly equal: ' + show(a) + ' !== ' + show(b))); },
      equal: function (a, b, msg) { if (a != b) throw AssertionError(msg || (show(a) + ' != ' + show(b))); },
      deepStrictEqual: function (a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw AssertionError(msg || ('Expected values to be deep-equal: ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b))); },
      ok: function (v, msg) { if (!v) throw AssertionError(msg ? String(msg) : 'The expression evaluated to a falsy value'); },
      throws: function (fn, msg) { try { fn(); } catch (e) { return; } throw AssertionError(msg || 'Missing expected exception.'); }
    };

    function normalizeFileMap(source) {
      var map = {};
      if (typeof source.forEach === 'function' && typeof source.get === 'function') {
        source.forEach(function (val, key) { if (val != null) map[abs(key)] = String(val); });
        return map;
      }
      Object.keys(source).forEach(function (key) {
        if (source[key] != null) map[abs(key)] = String(source[key]);
      });
      return map;
    }

    function matchesOnly(filePath, onlyList) {
      var rel = filePath.indexOf(CWD + '/') === 0 ? filePath.slice(CWD.length + 1) : filePath;
      var base = nameOf(filePath);
      for (var i = 0; i < onlyList.length; i++) {
        var raw = String(onlyList[i] || '').trim();
        if (!raw) continue;
        var clean = raw.replace(/^\.\//, '');
        if (abs(raw) === filePath || rel === clean || base === clean) return true;
      }
      return false;
    }

    function runProjectTests(options) {
      var opts = options || {};
      var fileMap = opts.files != null ? normalizeFileMap(opts.files) : files;
      var root = CWD + '/test';
      var testFiles = Object.keys(fileMap).filter(function (p) { return p.indexOf(root + '/') === 0 && /\.test\.js$/.test(p); }).sort();
      if (opts.only != null) {
        var onlyList = Array.isArray(opts.only) ? opts.only : [opts.only];
        testFiles = testFiles.filter(function (p) { return matchesOnly(p, onlyList); });
      }
      var lines = [], pass = 0, fail = 0, cache = {};
      var load = function (file, testFn) {
        if (cache[file]) return cache[file].exports;
        if (!(file in fileMap)) {
          var tries = [file + '.js', file + '/index.js'].filter(function (x) { return x in fileMap; });
          if (!tries.length) throw new Error("Cannot find module '" + file.replace(CWD + '/', './') + "'");
          file = tries[0];
          if (cache[file]) return cache[file].exports;
        }
        var mod = { exports: {} }; cache[file] = mod;
        var req = function (spec) {
          if (spec === 'node:assert' || spec === 'assert') return assertModule;
          if (spec === 'node:test' || spec === 'test') return testFn;
          if (spec.charAt(0) !== '.') throw new Error("Cannot find module '" + spec + "'");
          return load(norm(parentOf(file) + '/' + spec), testFn);
        };
        (new Function('module', 'exports', 'require', fileMap[file]))(mod, mod.exports, req);
        return mod.exports;
      };
      testFiles.forEach(function (f) {
        var rel = f.replace(CWD + '/', '');
        var registered = [];
        var testFn = function (name, fn) { registered.push({ name: name, fn: fn }); };
        cache = {};
        try { load(f, testFn); } catch (e) { fail++; lines.push('✖ ' + T('testLoadFailed', { file: rel }, rel + ' 加载失败')); lines.push('  ' + (e.name || 'Error') + ': ' + e.message); return; }
        registered.forEach(function (t) {
          try { t.fn(); pass++; lines.push('✔ ' + t.name + ' (' + rel + ')'); }
          catch (e) { fail++; lines.push('✖ ' + t.name + ' (' + rel + ')'); lines.push('  ' + (e.name || 'Error') + ': ' + e.message); }
        });
      });
      lines.push('ℹ tests ' + (pass + fail), 'ℹ pass ' + pass, 'ℹ fail ' + fail);
      return { pass: pass, fail: fail, total: pass + fail, output: lines.join('\n') };
    }

    // ---------------- 只认识几条命令的 shell ----------------
    var listFilesUnder = function (d) { return order.filter(function (p) { return p in files && (p === d || p.indexOf(d + '/') === 0); }); };
    function makeFsView(targetFs) {
      if (!targetFs || targetFs === fs) {
        return {
          isGlobal: true,
          isDir: function (a) { return !!dirs[a]; },
          isFile: function (a) { return a in files; },
          readFile: function (a, shown) {
            if (dirs[a]) throw nodeError('EISDIR', 'illegal operation on a directory, read', shown || a);
            if (!(a in files)) throw nodeError('ENOENT', 'no such file or directory, open', shown || a);
            return files[a];
          },
          mkdir: function (a) { addDir(a); },
          writeFile: function (a, content) { addFile(a, content); },
          rm: function (a, opts, shown) { removePath(a, opts || {}, shown || a); },
          childrenOf: function (d) { return childrenOf(d); },
          listFilesUnder: function (d) { return listFilesUnder(d); },
          listAllUnder: function (d) {
            return order.filter(function (x) {
              return (x === d || x.indexOf(d + '/') === 0) && (x in files || dirs[x]);
            }).sort();
          },
          snapshotFiles: function () { return files; }
        };
      }
      var view = {
        isGlobal: false,
        isDir: function (a) {
          try { return !!targetFs.existsSync(a) && !!targetFs.statSync(a).isDirectory(); } catch (e) { return false; }
        },
        isFile: function (a) {
          try { return !!targetFs.existsSync(a) && !!targetFs.statSync(a).isFile(); } catch (e) { return false; }
        },
        readFile: function (a, shown) {
          if (view.isDir(a)) throw nodeError('EISDIR', 'illegal operation on a directory, read', shown || a);
          if (!view.isFile(a)) throw nodeError('ENOENT', 'no such file or directory, open', shown || a);
          return String(targetFs.readFileSync(a, 'utf8'));
        },
        mkdir: function (a) {
          if (targetFs.mkdirSync) targetFs.mkdirSync(a, { recursive: true });
        },
        writeFile: function (a, content) {
          if (targetFs.mkdirSync) targetFs.mkdirSync(parentOf(a), { recursive: true });
          targetFs.writeFileSync(a, String(content));
        },
        rm: function (a, opts, shown) {
          if (targetFs.rmSync) targetFs.rmSync(a, opts || {});
          else throw nodeError('ENOSYS', 'rmSync not supported', shown || a);
        },
        childrenOf: function (d) {
          if (!view.isDir(d)) return [];
          return targetFs.readdirSync(d).map(function (name) { return d === '/' ? '/' + name : d + '/' + name; });
        },
        listFilesUnder: function (d) {
          if (view.isFile(d)) return [d];
          if (!view.isDir(d)) return [];
          var out = [];
          var walk = function (dir) {
            view.childrenOf(dir).forEach(function (child) {
              if (view.isDir(child)) walk(child);
              else if (view.isFile(child)) out.push(child);
            });
          };
          walk(d);
          return out;
        },
        listAllUnder: function (d) {
          if (!view.isFile(d) && !view.isDir(d)) return [];
          var out = [d];
          var walk = function (dir) {
            view.childrenOf(dir).forEach(function (child) {
              out.push(child);
              if (view.isDir(child)) walk(child);
            });
          };
          if (view.isDir(d)) walk(d);
          return out.sort();
        },
        snapshotFiles: function () {
          var snap = {};
          view.listFilesUnder(CWD).forEach(function (p) {
            snap[p] = String(targetFs.readFileSync(p, 'utf8'));
          });
          return snap;
        },
        // overlay 自己记着改了哪些文件，git status 以它的基线为准，像 worktree 对比自己的 HEAD
        changes: typeof targetFs.changedFiles === 'function' ? function () {
          return targetFs.changedFiles().map(function (rel) {
            var a = abs(CWD + '/' + rel);
            var kind = !view.isFile(a) ? 'del' : (a in initialFiles ? 'mod' : 'new');
            return { kind: kind, path: path.relative(CWD, a) };
          });
        } : null
      };
      return view;
    }
    function changedEntries(fileMap) {
      var cur = fileMap || files;
      var out = [];
      Object.keys(cur).forEach(function (p) {
        if (p.indexOf('/workspace/') >= 0 && p.indexOf(CWD + '/') !== 0) return;
        var rel = p.replace(CWD + '/', '');
        if (!(p in initialFiles)) out.push({ kind: 'new', path: rel });
        else if (cur[p] !== initialFiles[p]) out.push({ kind: 'mod', path: rel });
      });
      Object.keys(initialFiles).forEach(function (p) {
        if (p.indexOf('/workspace/') >= 0 && p.indexOf(CWD + '/') !== 0) return;
        if (!(p in cur)) out.push({ kind: 'del', path: p.replace(CWD + '/', '') });
      });
      return out;
    }
    function changedFiles(fileMap, entries) {
      var labels = {
        new: T('gitNewFile', null, '新文件：   '),
        mod: T('gitModified', null, '修改：     '),
        del: T('gitDeleted', null, '删除：     ')
      };
      return (entries || changedEntries(fileMap)).map(function (e) { return labels[e.kind] + e.path; });
    }
    function matchParen(cmd, open) {
      for (var depth = 0, j = open; j < cmd.length; j++) {
        if (cmd.charAt(j) === '(') depth++;
        else if (cmd.charAt(j) === ')' && --depth === 0) return j;
      }
      return cmd.length - 1;
    }
    function splitOps(cmd) {
      var parts = [], cur = '', q = null;
      for (var i = 0; i < cmd.length; i++) {
        var ch = cmd.charAt(i), two = cmd.substr(i, 2);
        if (q) { cur += ch; if (ch === q) q = null; continue; }
        if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
        if (two === '$(') { var close = matchParen(cmd, i + 1); cur += cmd.slice(i, close + 1); i = close; continue; }
        if (two === '&&' || two === '||') { parts.push(cur, two); cur = ''; i++; continue; }
        if (ch === '&' && cmd.charAt(i - 1) !== '>' && cmd.charAt(i + 1) !== '>') { parts.push(cur, '&'); cur = ''; continue; }
        if (ch === ';' || ch === '|' || ch === '\n') { parts.push(cur, ch === '|' ? '|' : ';'); cur = ''; continue; }
        cur += ch;
      }
      parts.push(cur);
      return parts;
    }
    function wcCount(flags, text) {
      var lines = text ? text.split('\n').length - (/\n$/.test(text) ? 1 : 0) : 0;
      var words = (text.match(/\S+/g) || []).length;
      var bytes = 0;
      for (var i = 0; i < text.length; i++) {
        var code = text.charCodeAt(i);
        if (code >= 0xd800 && code <= 0xdbff) { bytes += 4; i++; } else bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : 3;
      }
      if (/c/.test(flags)) return String(bytes);
      if (/w/.test(flags)) return String(words);
      if (/l/.test(flags)) return String(lines);
      return lines + ' ' + words + ' ' + bytes;
    }
    function grepMatcher(pat, flags) {
      var ci = flags.indexOf('i') >= 0;
      var alts = pat.indexOf('\\|') >= 0 ? pat.split('\\|') : flags.indexOf('E') >= 0 ? pat.split('|') : [pat];
      alts = alts.map(function (x) { return ci ? x.toLowerCase() : x; });
      return function (l) { var t = ci ? l.toLowerCase() : l; return alts.some(function (x) { return t.indexOf(x) >= 0; }); };
    }

    function execSyncForFs(targetFs, cmd) {
      var view = makeFsView(targetFs);
      var shellDir = null;
      var curAbs = function (p) { return abs(p, shellDir); };
      var shellEnv = function () { return { PWD: shellDir || CWD, HOME: '/home/me', PATH: '/usr/local/bin:/usr/bin:/bin', USER: 'me', SHELL: '/bin/bash' }; };
      var glob = function (token) {
        var cut = token.lastIndexOf('/'), dir = cut >= 0 ? token.slice(0, cut) : '', base = token.slice(cut + 1);
        var at = curAbs(dir || '.');
        if (dir.indexOf('*') >= 0 || !view.isDir(at)) return [token];
        var re = new RegExp('^' + base.replace(/[.+^$(){}|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
        var names = view.childrenOf(at).map(function (p) { return p.slice(p.lastIndexOf('/') + 1); })
          .filter(function (n) { return re.test(n) && (base.charAt(0) === '.' || n.charAt(0) !== '.'); }).sort();
        return names.length ? names.map(function (n) { return (cut >= 0 ? dir + '/' : '') + n; }) : [token];
      };
      var splitArgs = function (s) {
        var out = [], m, re = /"([^"]*)"|'([^']*)'|(\S+)/g;
        while ((m = re.exec(s))) {
          if (m[3] != null && m[3].indexOf('*') >= 0) out.push.apply(out, glob(m[3]));
          else out.push(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]);
        }
        return out;
      };
      var substitute = function (seg) {
        var at = seg.indexOf('$(');
        while (at >= 0) {
          var close = matchParen(seg, at + 1), saved = shellDir, r;
          try { r = execChain(seg.slice(at + 2, close)); } finally { shellDir = saved; }
          var value = (r.forever != null ? r.forever : r.output || '').replace(/\n+$/, '');
          seg = seg.slice(0, at) + value + seg.slice(close + 1);
          at = seg.indexOf('$(', at + value.length);
        }
        return seg;
      };
      var prepareSegment = function (seg, lastCode) {
        var env = shellEnv();
        return substitute(seg).replace(/\$!/g, String(lastPid || '')).replace(/^\s*\(+|\)+\s*$/g, '').replace(/&>>?/g, '>').replace(/\s*\d?>&\d/g, '').replace(/\s*\d?>>?\s*\/dev\/null/g, '').replace(/\s*2>>?\s*\S+/g, '')
          .replace(/\$\?/g, String(lastCode)).replace(/\$0\b/g, 'bash')
          .replace(/\$\{?([A-Z_]+)\}?/g, function (m, name) { return env[name] != null ? env[name] : ''; }).trim();
      };
      var takeRedirect = function (seg) {
        var m = seg.match(/\s*1?(>>?)\s*("[^"]*"|'[^']*'|[^\s"'>]+)\s*$/);
        if (!m) return { seg: seg, file: null };
        return { seg: seg.slice(0, m.index).trim(), file: m[2].replace(/^["']|["']$/g, ''), append: m[1] === '>>' };
      };
      var writeRedirect = function (r, red) {
        var target = curAbs(red.file);
        if (view.isDir(target)) return { output: 'bash: ' + red.file + ': Is a directory\n', exitCode: 1 };
        if (!view.isDir(parentOf(target))) return { output: 'bash: ' + red.file + ': No such file or directory\n', exitCode: 1 };
        var prev = red.append && view.isFile(target) ? view.readFile(target, red.file) : '';
        view.writeFile(target, prev + r.output);
        return { output: '', exitCode: r.exitCode };
      };
      var execPiped = function (seg, input) {
        var a = splitArgs(seg), c = a[0] || '';
        var lines = input.replace(/\n$/, '').split('\n');
        var n = 10, ni = a.indexOf('-n');
        if (ni >= 0) n = Number(a[ni + 1]) || 10;
        else if (a[1] && /^-\d+$/.test(a[1])) n = Number(a[1].slice(1));
        var text = function (ls) { return ls.length && input ? ls.join('\n') + '\n' : ''; };
        if (c === 'head') return { output: text(lines.slice(0, n)), exitCode: 0 };
        if (c === 'tail') return { output: text(lines.slice(-n)), exitCode: 0 };
        if (c === 'cat') return { output: input, exitCode: 0 };
        if (c === 'wc') return { output: wcCount(a.slice(1).filter(function (x) { return x.charAt(0) === '-'; }).join(''), input) + '\n', exitCode: 0 };
        if (c === 'grep') {
          var flags = a.slice(1).filter(function (x) { return x.charAt(0) === '-'; }).join('');
          var pat = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; })[0] || '';
          var hit = grepMatcher(pat, flags);
          var kept = lines.filter(function (l) { return flags.indexOf('v') >= 0 ? !hit(l) : hit(l); });
          return { output: text(kept), exitCode: kept.length ? 0 : 1 };
        }
        return execOne(seg);
      };
      var execTimeout = function (raw) {
        var m = /^timeout\s+(?:-\S+\s+)*(\d+(?:\.\d+)?)([smh]?)\s+([\s\S]+)$/.exec(raw);
        if (!m) return { output: T('shellTimeoutUsage', null, 'timeout: 用法是 timeout 秒数 命令') + '\n', exitCode: 125 };
        var secs = Number(m[1]) * (m[2] === 'm' ? 60 : m[2] === 'h' ? 3600 : 1);
        var r = execOne(m[3]);
        if (r.forever != null) return { sleep: secs, output: r.forever, exitCode: 124 };
        return r;
      };
      var execChain = function (raw) {
        var parts = splitOps(raw), out = '', code = 0, stdin = null, run = true, wait = 0;
        for (var i = 0; i < parts.length; i += 2) {
          var red = takeRedirect(prepareSegment(parts[i], code)), seg = red.seg, op = parts[i + 1], r = null;
          if (run) r = !seg ? { output: '', exitCode: 0 } : stdin != null ? execPiped(seg, stdin) : execOne(seg);
          if (r && r.exitCode === 127 && /(2|&)>>?\s*\/dev\/null/.test(parts[i])) r = { output: '', exitCode: 127 };
          if (r && op === '&') {
            lastPid = nextPid++;
            if (r.forever != null) { jobs.push({ pid: lastPid, command: seg }); r = { output: r.forever, exitCode: 0 }; }
            if (r.sleep != null) r = { output: '', exitCode: 0 };
            r = red.file ? writeRedirect(r, red) : r;
            out += r.output; code = 0; stdin = null; run = true;
            continue;
          }
          if (r && r.forever != null) return { forever: out + r.forever };
          if (r && r.sleep != null) { wait += r.sleep; r = { output: r.output || '', exitCode: r.exitCode || 0 }; }
          if (r && red.file) r = writeRedirect(r, red);
          if (op === '|') { stdin = r ? r.output : ''; continue; }
          stdin = null;
          if (r) { out += r.output; code = r.exitCode; }
          run = op === '&&' ? code === 0 : op === '||' ? code !== 0 : true;
        }
        return wait ? { sleep: wait, output: out, exitCode: code } : { output: out, exitCode: code };
      };
      var execOne = function (raw) {
        var a = splitArgs(raw), c = a[0] || '';
        var ok = function (o) { return { output: o, exitCode: 0 }; };
        var bad = function (o, code) { return { output: o, exitCode: code == null ? 1 : code }; };
        try {
          if (c === 'pwd') return ok((shellDir || CWD) + '\n');
          if (c === 'cd') {
            var to = curAbs(a[1] || '~');
            if (!view.isDir(to)) return bad('bash: cd: ' + (a[1] || '~') + ': No such file or directory\n', 1);
            shellDir = to;
            return ok('');
          }
          if (c === 'which') return ok(a.slice(1).filter(function (x) { return /^(node|npm|git|ls|cat|grep)$/.test(x); }).map(function (x) { return '/usr/local/bin/' + x; }).join('\n') + '\n');
          if ((c === 'node' || c === 'npm') && (a[1] === '--version' || a[1] === '-v')) return ok(c === 'node' ? 'v22.11.0\n' : '10.9.0\n');
          if (c === 'find') {
            var action = a.filter(function (x) { return /^-(delete|exec|execdir|ok)$/.test(x); })[0];
            if (action) return bad(T('shellFindUnsupported', { action: action }, 'find: ' + action + ' 模拟 shell 没有实现') + '\n', 1);
            var where2 = curAbs(a[1] && a[1].charAt(0) !== '-' ? a[1] : '.'), ni2 = a.indexOf('-name'), ti = a.indexOf('-type');
            var globRe = ni2 >= 0 ? new RegExp('^' + String(a[ni2 + 1] || '*').replace(/[.+^$(){}|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$') : null;
            var type = ti >= 0 ? a[ti + 1] : '';
            var found = view.listAllUnder(where2).filter(function (x) {
              if (type === 'f' && !view.isFile(x)) return false;
              if (type === 'd' && !view.isDir(x)) return false;
              return !globRe || globRe.test(nameOf(x));
            });
            var base = a[1] && a[1].charAt(0) !== '-' ? a[1].replace(/\/$/, '') : '.';
            return ok(found.map(function (x) { return x === where2 ? base : base + x.slice(where2.length); }).join('\n') + (found.length ? '\n' : ''));
          }
          if (c === 'echo') return ok(a.slice(1).join(' ') + '\n');
          if (c === 'true' || c === ':') return ok('');
          if (c === 'mkdir') {
            a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; }).forEach(function (d) { view.mkdir(curAbs(d)); });
            return ok('');
          }
          if (c === 'touch') {
            a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; }).forEach(function (f) {
              var tf = curAbs(f);
              if (!view.isDir(parentOf(tf))) throw new Error("cannot touch '" + f + "': No such file or directory");
              if (!view.isFile(tf)) view.writeFile(tf, '');
            });
            return ok('');
          }
          if (c === 'cp' || c === 'mv') {
            var pair = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; });
            var from = curAbs(pair[0] || ''), to = curAbs(pair[1] || '');
            if (!view.isFile(from)) throw new Error("cannot stat '" + pair[0] + "': No such file or directory");
            if (view.isDir(to)) to = to + '/' + nameOf(from);
            if (!view.isDir(parentOf(to))) throw new Error("cannot create '" + pair[1] + "': No such file or directory");
            view.writeFile(to, view.readFile(from, pair[0]));
            if (c === 'mv') view.rm(from, { force: true }, pair[0]);
            return ok('');
          }
          if (c === 'false') return bad('', 1);
          if (c === 'printf') {
            var args = a.slice(2), k = 0;
            return ok(String(a[1] || '').replace(/%[sd]/g, function () { return args[k++] || ''; }).replace(/\\n/g, '\n').replace(/\\t/g, '\t'));
          }
          if (c === 'test' || c === '[') {
            var t = a.slice(1).filter(function (x) { return x !== ']'; }), tp = t[1] ? curAbs(t[1]) : '';
            var yes = t[0] === '-d' ? view.isDir(tp) : t[0] === '-f' ? view.isFile(tp) : t[0] === '-e' ? (view.isFile(tp) || view.isDir(tp)) : t[0] === '-n' ? !!t[1] : t[0] === '-z' ? !t[1] : t.length === 1 ? !!t[0] : false;
            return yes ? ok('') : bad('', 1);
          }
          if (c === 'ls') {
            var targets = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; });
            if (!targets.length) targets = ['.'];
            var showAll = a.some(function (x) { return /^-\w*a/.test(x); });
            var lsOut = [], lsCode = 0;
            targets.forEach(function (target) {
              var at = curAbs(target);
              if (view.isFile(at)) { lsOut.push(target); return; }
              if (!view.isDir(at)) { lsOut.push('ls: cannot access \'' + target + '\': No such file or directory'); lsCode = 2; return; }
              var names = view.childrenOf(at).map(nameOf).filter(function (n) { return showAll || n.charAt(0) !== '.'; }).sort();
              if (targets.length > 1) lsOut.push((lsOut.length ? '\n' : '') + target + ':');
              lsOut = lsOut.concat(names);
            });
            return { output: lsOut.join('\n') + (lsOut.length ? '\n' : ''), exitCode: lsCode };
          }
          if (c === 'cat') {
            var numbered = a.indexOf('-n') >= 0;
            var text = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; }).map(function (f) { return view.readFile(curAbs(f), f); }).join('');
            if (!numbered) return ok(text);
            return ok(text.replace(/\n$/, '').split('\n').map(function (l, i) { return String(i + 1).padStart(6, ' ') + '\t' + l; }).join('\n') + '\n');
          }
          if (c === 'head' || c === 'tail') {
            var n = 10, f = a[a.length - 1], ni = a.indexOf('-n');
            if (ni >= 0) n = Number(a[ni + 1]) || 10;
            var ls = view.readFile(curAbs(f), f).replace(/\n$/, '').split('\n');
            return ok((c === 'head' ? ls.slice(0, n) : ls.slice(-n)).join('\n') + '\n');
          }
          if (c === 'wc') { var wf = a[a.length - 1]; return ok(wcCount(a.slice(1, -1).filter(function (x) { return x.charAt(0) === '-'; }).join(''), view.readFile(curAbs(wf), wf)) + ' ' + wf + '\n'); }
          if (c === 'grep') {
            var flags = a.slice(1).filter(function (x) { return x.charAt(0) === '-'; }).join('');
            var rest = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; });
            var pat = rest[0] || '', where = curAbs(rest[1] || '.');
            var targets = view.isFile(where) ? [where] : view.listFilesUnder(where);
            var hits = [];
            var match = grepMatcher(pat, flags), onlyNames = /^-\w*l/.test(flags) || a.indexOf('-l') >= 0;
            targets.forEach(function (p) {
              var name = p.replace(CWD + '/', ''), found = false;
              view.readFile(p, p).split('\n').forEach(function (line, i) {
                if (!match(line)) return;
                if (!onlyNames) hits.push(name + ':' + (flags.indexOf('n') >= 0 ? (i + 1) + ':' : '') + line);
                else if (!found) hits.push(name);
                found = true;
              });
            });
            return hits.length ? ok(hits.join('\n') + '\n') : bad('', 1);
          }
          if (c === 'rm') {
            var rec = a.some(function (x) { return /^-\w*r/.test(x); }), force = a.some(function (x) { return /^-\w*f/.test(x); });
            a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; }).forEach(function (p) { view.rm(curAbs(p), { recursive: rec, force: force }, p); });
            return ok('');
          }
          if (c === 'sleep') return { sleep: Number(a[1]) || 0 };
          if (c === 'timeout') return execTimeout(raw.trim());
          if (c === 'nohup' || c === 'setsid') return execOne(raw.trim().replace(/^\S+\s+/, ''));
          if (c === 'disown' || c === 'wait') return ok('');
          if (c === 'env' || c === 'printenv') { var vars = shellEnv(); return ok(Object.keys(vars).map(function (k) { return k + '=' + vars[k]; }).join('\n') + '\n'); }
          if (c === 'jobs') return ok(jobs.map(function (j, n) { return '[' + (n + 1) + ']  Running    ' + j.command + ' &'; }).join('\n') + (jobs.length ? '\n' : ''));
          if (c === 'ps') return ok('  PID TTY      CMD\n 4100 pts/0    bash\n' + jobs.map(function (j) { return ' ' + j.pid + ' pts/0    ' + j.command + (/npm run dev/.test(j.command) ? '\n ' + (j.pid + 1) + ' pts/0    node server.js' : ''); }).join('\n') + (jobs.length ? '\n' : ''));
          if (c === 'kill' || c === 'pkill') { var before = jobs.length; jobs = c === 'kill' ? jobs.filter(function (j) { return a.indexOf(String(j.pid)) < 0 && a.indexOf(String(j.pid + 1)) < 0 && a.indexOf('%1') < 0; }) : []; return before !== jobs.length ? ok('') : bad(T('shellNoProcess', { cmd: c }, 'bash: ' + c + ': 没有这样的进程') + '\n', 1); }
          if (c === 'curl' || c === 'wget') {
            var url = a.slice(1).filter(function (x) { return x.charAt(0) !== '-'; })[0] || '';
            if (/(localhost|127\.0\.0\.1):3000/.test(url) && jobs.some(function (j) { return /dev|server/.test(j.command); })) return ok(serverSpecial + '¥12.50');
            return bad('curl: (7) Failed to connect to ' + url.replace(/^https?:\/\//, '').replace(/[:/].*$/, '') + ' port ' + ((/:(\d+)/.exec(url) || [])[1] || '80') + ': Connection refused\n', 7);
          }
          if ((c === 'npm' && (a[1] === 'test' || (a[1] === 'run' && a[2] === 'test') || a[1] === 't')) || (c === 'node' && a[1] === '--test')) {
            var testOpts = {};
            if (!view.isGlobal) testOpts.files = view.snapshotFiles();
            var onlyArgs = [];
            if (c === 'node') onlyArgs = a.slice(2).filter(function (x) { return x.charAt(0) !== '-'; });
            else {
              var sepIdx = a.indexOf('--');
              if (sepIdx >= 0) onlyArgs = a.slice(sepIdx + 1).filter(function (x) { return x.charAt(0) !== '-'; });
            }
            if (onlyArgs.length) testOpts.only = onlyArgs;
            var r = runProjectTests(testOpts);
            return { output: r.output + '\n', exitCode: r.fail ? 1 : 0 };
          }
          if (c === 'npm' && a[1] === 'run' && a[2] === 'build') return bad(buildLines.join('\n') + '\n', 1);
          if (c === 'npm' && a[1] === 'run' && a[2] === 'dev') return { forever: '> ' + projectName + '@1.0.0 dev\n> node server.js\n\n' + serverStarted + '3000\n' };
          if (c === 'node' && /^(\.\/)?server(\.js)?$/.test(a[1] || '') && view.isFile(CWD + '/server.js')) return { forever: serverStarted + '3000\n' };
          if (c === 'node') return bad(T('shellNodeUnsupported', null, 'node: 课程的模拟 shell 只支持 node --test、node -v / --version 与 node server.js（如果项目里有 server.js），不支持执行任意脚本或 -e；请改用 npm test 或 node --test') + '\n', 1);
          if (c === 'git') {
            if (a[1] === '-C') a.splice(1, 2);
            if (a[1] === 'status') {
              var snap = view.snapshotFiles();
              var entries = view.changes ? view.changes() : changedEntries(snap);
              if (a.some(function (x) { return /^(-s\w*|--short|--porcelain)$/.test(x); })) {
                var mark = { new: '??', mod: ' M', del: ' D' };
                var head = a.some(function (x) { return /^-\w*b|^--branch$/.test(x); }) ? ['## main...origin/main' + (ahead ? ' [ahead ' + ahead + ']' : '')] : [];
                return ok(head.concat(entries.map(function (e) { return mark[e.kind] + ' ' + e.path; })).join('\n') + (head.length || entries.length ? '\n' : ''));
              }
              var ch = changedFiles(snap, entries);
              return ok(T('gitOnBranch', null, '位于分支 main') + '\n'
                + (ahead ? T('gitAhead', { ahead: ahead }, "您的分支领先 'origin/main' 共 " + ahead + ' 个提交。') : T('gitUpToDate', null, "您的分支与上游分支 'origin/main' 一致。")) + '\n'
                + (ch.length ? T('gitUnstaged', null, '尚未暂存的变更：') + '\n' + ch.map(function (l) { return '  ' + l; }).join('\n') + '\n' : T('gitClean', null, '没有要提交的变更，工作区干净') + '\n'));
            }
            if (a[1] === 'diff') return ok(changedFiles(view.snapshotFiles(), view.changes ? view.changes() : null).join('\n') + '\n');
            if (a[1] === 'log') return ok(T('gitLog', null, '3f2a1c9 修好购物车总价\n9b1e0d4 加上优惠券逻辑\na1b2c3d 初始化 ' + projectName + ' 项目') + '\n');
            if (a[1] === 'add') return ok('');
            if (a[1] === 'commit') { ahead++; return ok('[main 3f2a1c9] ' + (a[a.indexOf('-m') + 1] || T('gitDefaultCommit', null, '提交')) + '\n'); }
            if (a[1] === 'push') { if (!ahead) return ok('Everything up-to-date\n'); ahead = 0; return ok('To github.com:example/' + projectName + '.git\n   a1b2c3d..3f2a1c9  main -> main\n'); }
            if (a[1] === 'rev-parse') {
              if (a.indexOf('--show-toplevel') >= 0) return ok(CWD + '\n');
              if (a.indexOf('--abbrev-ref') >= 0) return ok('main\n');
              if (a.indexOf('--is-inside-work-tree') >= 0) return ok('true\n');
              if (a.indexOf('HEAD') >= 0) return ok('3f2a1c9e5d7b8a6f4c2e1d0b9a8c7f6e5d4c3b2a\n');
            }
            if (a[1] === 'remote') return ok(a.indexOf('-v') >= 0 ? 'origin\tgit@github.com:example/' + projectName + '.git (fetch)\norigin\tgit@github.com:example/' + projectName + '.git (push)\n' : 'origin\n');
            if (a[1] === 'fetch') return ok('');
            if (a[1] === 'branch') return ok(a.indexOf('-vv') >= 0 ? '* main 3f2a1c9 [origin/main' + (ahead ? T('gitBranchAhead', { ahead: ahead }, ': 领先 ' + ahead) : '') + '] ' + T('gitLatestCommitMsg', null, '修好购物车总价') + '\n' : '* main\n');
            return bad(T('gitUnsupportedSubcmd', null, 'git: 这个子命令模拟 shell 没有实现') + '\n', 1);
          }
          return bad(T('shellNotFound', { cmd: c }, 'bash: ' + c + ': command not found（课程的模拟 shell 只认识常用命令：ls、cat、head、tail、grep、find、wc、echo、printf、test、pwd、cd、mkdir、touch、cp、mv、rm、npm test、npm run build、npm run dev、timeout、git status、git log 等）') + '\n', 127);
        } catch (e) {
          if (e.path && (e.code === 'ENOENT' || e.code === 'EISDIR')) return bad((c || 'bash') + ': ' + e.path + ': ' + (e.code === 'ENOENT' ? 'No such file or directory' : 'Is a directory') + '\n', 1);
          return bad((c || 'bash') + ': ' + e.message + '\n', 1);
        }
      };
      return execChain(cmd);
    }

    function abortError(output) { var e = new Error(T('cmdAborted', null, '命令已中止')); e.name = 'AbortError'; e.output = output; return e; }
    function runCommandWithFs(targetFs, command, options) {
      var signal = options && options.signal;
      var step = opStep('runCommand', { command: String(command) });
      history.push(String(command));
      return new Promise(function (resolve, reject) {
        if (signal && signal.aborted) { step.error = T('aborted', null, '已中止'); return reject(abortError('')); }
        var r = execSyncForFs(targetFs, String(command || '').trim());
        var finish = function (out) { step.result = { exitCode: out.exitCode, output: out.output.length > 300 ? out.output.slice(0, 300) + T('cmdTruncatedLines', { lines: out.output.split('\n').length }, '…（共 ' + out.output.split('\n').length + ' 行）') : out.output }; resolve(out); };
        if (r.forever != null || r.sleep != null) {
          var partial = r.forever != null ? r.forever : r.output || '';
          var timer = r.sleep != null ? setTimeout(function () { finish({ output: r.output || '', exitCode: r.exitCode || 0 }); }, r.sleep * 1000) : null;
          if (signal) signal.addEventListener('abort', function () { if (timer) clearTimeout(timer); step.error = T('abortedWithOutput', { output: partial.trim().split('\n').pop() }, '被中止，已有输出：' + partial.trim().split('\n').pop()); reject(abortError(partial)); });
          return;
        }
        setTimeout(function () { finish(r); }, 20);
      });
    }
    function runCommand(command, options) { return runCommandWithFs(fs, command, options); }

    // ---------------- 模拟用户：确认框 ----------------
    function confirm(question) {
      var step = opStep('confirm', { question: String(question) });
      confirmAsked.push(String(question));
      var yesLabel = T('confirmYes', null, '同意'), noLabel = T('confirmNo', null, '拒绝');
      if (typeof __hostConfirm === 'function') {
        step.result = T('confirmWaiting', null, '等你点…');
        kit.log('log', T('confirmOpenedLog', { question: question }, '[确认] ' + question + ' → 页面弹出了确认框，等你来点'));
        return __hostConfirm(String(question)).then(function (answer) {
          var ok = answer === 'true';
          step.result = ok ? yesLabel : noLabel;
          kit.log('log', T('confirmUserChoiceLog', { choice: ok ? yesLabel : noLabel }, '[确认] 你选了「' + (ok ? yesLabel : noLabel) + '」'));
          return ok;
        });
      }
      step.result = confirmAnswer ? yesLabel : noLabel;
      kit.log('log', T('confirmMockChoiceLog', { question: question, choice: confirmAnswer ? yesLabel : noLabel }, '[确认] ' + question + ' → 模拟用户选了「' + (confirmAnswer ? yesLabel : noLabel) + '」'));
      return Promise.resolve(confirmAnswer);
    }

    // ---------------- 工具工厂：createTools(fs) ----------------
    var READ_MAX_LINES = 40, BASH_MAX_LINES = 30, GREP_MAX_MATCHES = 20;
    var schemaProps = function (o) { return { type: 'object', properties: o.props, required: o.required }; };
    function createTools(targetFs) {
      var fsys = targetFs || fs;
      var readF = fsys === fs ? function (p) { return readText(p); } : function (p) { return String(fsys.readFileSync(p, 'utf8')); };
      var lsTool = {
        name: 'ls', description: T('lsDesc', null, '列出目录里的文件和子目录，子目录名后面带 /'),
        snippet: T('lsSnippet', null, '列出目录内容'), guidelines: [],
        parameters: schemaProps({ props: { path: { type: 'string', description: T('lsPathDesc', null, '要列出的目录，不填就是当前目录') } }, required: [] }),
        execute: function (args) {
          var dir = path.resolve(args.path || '.');
          var names = fsys.readdirSync(dir).sort();
          return names.map(function (n) { return fsys.statSync(path.join(dir, n)).isDirectory() ? n + '/' : n; }).join('\n') || T('emptyDir', null, '(空目录)');
        }
      };
      var readTool = {
        name: 'read', description: T('readDesc', null, '读取文件内容。大文件会截断，按提示用 offset 继续读'),
        snippet: T('readSnippet', null, '读取文件内容'), guidelines: [T('readGuide', null, '看文件内容用 read，不要用 cat 或 sed')],
        parameters: schemaProps({ props: { path: { type: 'string', description: T('readPathDesc', null, '文件路径，相对于当前目录') }, offset: { type: 'number', description: T('readOffsetDesc', null, '从第几行开始读，从 1 开始') }, limit: { type: 'number', description: T('readLimitDesc', null, '最多读几行') } }, required: ['path'] }),
        execute: function (args) {
          var lines = readF(path.resolve(args.path)).split('\n');
          var start = (args.offset || 1) - 1;
          if (start >= lines.length) throw new Error(T('readOffsetOob', { offset: args.offset, total: lines.length }, 'offset ' + args.offset + ' 超出了文件末尾（共 ' + lines.length + ' 行）'));
          var count = Math.min(args.limit || READ_MAX_LINES, READ_MAX_LINES);
          var shown = lines.slice(start, start + count);
          var end = start + shown.length;
          if (end >= lines.length) return shown.join('\n');
          return shown.join('\n') + '\n\n' + T('readTruncated', { start: start + 1, end: end, total: lines.length, next: end + 1 }, '[显示第 ' + (start + 1) + '-' + end + ' 行，共 ' + lines.length + ' 行。用 offset=' + (end + 1) + ' 继续读。]');
        }
      };
      var grepTool = {
        name: 'grep', description: T('grepDesc', null, '在项目文件里搜索文字，返回 文件:行号: 内容'),
        snippet: T('grepSnippet', null, '按内容搜索文件'), guidelines: [],
        parameters: schemaProps({ props: { pattern: { type: 'string', description: T('grepPatternDesc', null, '要搜索的文字') }, path: { type: 'string', description: T('grepPathDesc', null, '在哪个目录里搜，不填就是当前目录') } }, required: ['pattern'] }),
        execute: function (args) {
          var hits = [];
          var walk = function (dir) {
            fsys.readdirSync(dir).sort().forEach(function (name) {
              var full = path.join(dir, name);
              if (name === 'node_modules' || name.charAt(0) === '.') return;
              if (fsys.statSync(full).isDirectory()) return walk(full);
              readF(full).split('\n').forEach(function (line, i) {
                if (line.indexOf(args.pattern) >= 0) hits.push(path.relative(CWD, full) + ':' + (i + 1) + ': ' + line.trim());
              });
            });
          };
          walk(path.resolve(args.path || '.'));
          if (hits.length === 0) return T('grepNoMatch', null, '没有找到匹配的内容');
          if (hits.length > GREP_MAX_MATCHES) return hits.slice(0, GREP_MAX_MATCHES).join('\n') + '\n\n' + T('grepTruncated', { shown: GREP_MAX_MATCHES, total: hits.length }, '[只显示前 ' + GREP_MAX_MATCHES + ' 条，共 ' + hits.length + ' 条]');
          return hits.join('\n');
        }
      };
      var writeTool = {
        name: 'write', description: T('writeDesc', null, '新建或整个覆盖一个文件，上级目录不存在时会自动创建'),
        snippet: T('writeSnippet', null, '新建或整个覆盖文件'), guidelines: [T('writeGuide', null, 'write 只用来新建文件或整篇重写')],
        parameters: schemaProps({ props: { path: { type: 'string', description: T('filePathDesc', null, '文件路径') }, content: { type: 'string', description: T('writeContentDesc', null, '完整的文件内容') } }, required: ['path', 'content'] }),
        execute: function (args) {
          var file = path.resolve(args.path);
          if (fsys.mkdirSync) fsys.mkdirSync(path.dirname(file), { recursive: true });
          fsys.writeFileSync(file, args.content);
          return T('wroteFile', { path: args.path }, '已写入 ' + args.path);
        }
      };
      var editTool = {
        name: 'edit', description: T('editDesc', null, '精确替换文件里的文字。每处 oldText 都必须和原文件一字不差，并且只出现一次'),
        snippet: T('editSnippet', null, '精确替换文件里的文字，一次可以改几处'), guidelines: [
          T('editGuide1', null, '改文件之前先用 read 看原文，oldText 要和原文一字不差'),
          T('editGuide2', null, '同一个文件的几处修改放进一次 edit 调用')
        ],
        parameters: schemaProps({ props: { path: { type: 'string', description: T('filePathDesc', null, '文件路径') }, edits: { type: 'array', description: T('editEditsDesc', null, '要替换的几处，都对照原文件匹配，不能重叠'), items: { type: 'object', properties: { oldText: { type: 'string' }, newText: { type: 'string' } }, required: ['oldText', 'newText'] } } }, required: ['path', 'edits'] }),
        execute: function (args) {
          var file = path.resolve(args.path);
          var content = readF(file);
          var edits = args.edits || [{ oldText: args.oldText, newText: args.newText }];
          var spans = edits.map(function (e, i) {
            var count = content.split(e.oldText).length - 1;
            if (!e.oldText || count === 0) throw new Error(T('editNotFound', { i: i, path: args.path }, 'edits[' + i + ']：在 ' + args.path + ' 里找不到 oldText。oldText 必须和文件内容一字不差，包括空格和换行。'));
            if (count > 1) throw new Error(T('editNotUnique', { i: i, path: args.path, count: count }, 'edits[' + i + ']：oldText 在 ' + args.path + ' 里出现了 ' + count + ' 次，必须唯一。多带几行上下文再试。'));
            var start = content.indexOf(e.oldText);
            return { start: start, end: start + e.oldText.length, newText: e.newText };
          }).sort(function (x, y) { return x.start - y.start; });
          for (var i = 1; i < spans.length; i++) if (spans[i].start < spans[i - 1].end) throw new Error(T('editOverlap', { path: args.path }, '有两处 edits 在 ' + args.path + ' 里重叠了，合成一处再改。'));
          var result = '', at = 0;
          spans.forEach(function (s) { result += content.slice(at, s.start) + s.newText; at = s.end; });
          fsys.writeFileSync(file, result + content.slice(at));
          return T('editedFile', { path: args.path, count: spans.length }, '已在 ' + args.path + ' 替换 ' + spans.length + ' 处。');
        }
      };
      var bashTool = {
        name: 'bash', description: T('bashDesc', null, '在项目目录里运行一条 shell 命令，返回输出。命令可能一直不结束时，传 timeout（秒）'),
        snippet: T('bashSnippet', null, '运行 shell 命令'), guidelines: [T('bashGuide', null, '可能一直不结束的命令（比如 dev server）要传 timeout')],
        parameters: schemaProps({ props: { command: { type: 'string', description: T('bashCmdDesc', null, '要运行的命令') }, timeout: { type: 'number', description: T('bashTimeoutDesc', null, '超时秒数，可以不填') } }, required: ['command'] }),
        execute: async function (args, signal) {
          var sig = signal && typeof signal.aborted === 'boolean' ? signal : (signal && signal.signal);
          var controller = new AbortController();
          var onAbort = function () { controller.abort(); };
          if (sig) {
            if (sig.aborted) controller.abort();
            else sig.addEventListener('abort', onAbort);
          }
          var timer = args.timeout ? setTimeout(function () { controller.abort(); }, args.timeout * 1000) : null;
          var result;
          try { result = await runCommandWithFs(fsys, args.command, { signal: controller.signal }); }
          catch (e) {
            if (sig && sig.aborted) throw e;
            throw new Error((e.output || '') + '\n' + T('bashTimedOut', { timeout: args.timeout }, '命令超时（' + args.timeout + ' 秒）'));
          }
          finally {
            if (timer) clearTimeout(timer);
            if (sig) sig.removeEventListener('abort', onAbort);
          }
          var lines = result.output.replace(/\n$/, '').split('\n');
          var output = result.output.trim() === '' ? T('bashNoOutput', null, '(没有输出)') : lines.length > BASH_MAX_LINES
            ? lines.slice(-BASH_MAX_LINES).join('\n') + '\n\n' + T('bashTail', { start: lines.length - BASH_MAX_LINES + 1, end: lines.length, total: lines.length }, '[显示第 ' + (lines.length - BASH_MAX_LINES + 1) + '-' + lines.length + ' 行，共 ' + lines.length + ' 行]')
            : lines.join('\n');
          if (result.exitCode !== 0) throw new Error(output + '\n\n' + T('bashExitCode', { code: result.exitCode }, '命令退出码 ' + result.exitCode));
          return output;
        }
      };
      return [lsTool, readTool, grepTool, writeTool, editTool, bashTool];
    }

    function setProject(next) {
      if (!next) return;
      if (next.initialFiles) initialList = next.initialFiles;
      if (next.buildLines) buildLines = next.buildLines;
    }

    function reset(hidden) {
      resetFs(hidden);
      history = [];
      confirmAnswer = false;
      confirmAsked = [];
    }

    function changes() {
      var changed = {}, removed = [];
      Object.keys(files).forEach(function (p) { if (files[p] !== initialFiles[p]) changed[p] = files[p]; });
      Object.keys(initialFiles).forEach(function (p) { if (!(p in files)) removed.push(p); });
      return { changed: changed, removed: removed };
    }

    var checkKit = {
      read: function (p) { var x = abs(p); return x in files ? files[x] : null; },
      write: function (p, c) { addFile(abs(p), c); },
      remove: function (p) { removePath(abs(p), { recursive: true, force: true }, p); },
      exists: function (p) { var x = abs(p); return x in files || !!dirs[x]; },
      tests: function (opts) { return runProjectTests(opts); },
      commands: function () { return history.slice(); },
      setConfirm: function (v) { confirmAnswer = !!v; },
      confirms: function () { return confirmAsked.slice(); },
      createTools: createTools,
      cwd: CWD
    };

    return {
      cwd: CWD,
      fs: fs,
      path: path,
      readText: readText,
      runProjectTests: runProjectTests,
      runCommand: runCommand,
      confirm: confirm,
      createTools: createTools,
      setProject: setProject,
      reset: reset,
      changes: changes,
      checkKit: checkKit,
      kw: KW
    };
  };
})();
`;
