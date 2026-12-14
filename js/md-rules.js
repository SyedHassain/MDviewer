(function (root) {
  "use strict";

  var allowedTags = new Set((
    "a abbr b blockquote br caption code del details div em h1 h2 h3 h4 h5 h6 " +
    "hr i img input kbd li ol p pre s section small span strong sub summary sup " +
    "table tbody td th thead tr ul"
  ).split(/\s+/));
  var blockedTags = new Set(("script style iframe object embed form").split(" "));
  var allowedAttributes = new Set((
    "alt class colspan rowspan scope start checked disabled type href src title align"
  ).split(" "));

  function escapeHtml(value) {
    return String(value).replace(/[&<>"]/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[character];
    });
  }

  function safeUrl(value, image) {
    var url = String(value).trim().replace(/[\u0000-\u0020]+/g, "");
    if (/^(?:javascript|vbscript|file):/i.test(url)) return "";
    if (/^data:/i.test(url)) return "";
    if (image && /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url) && !/^https?:/i.test(url)) return "";
    if (image && /^https?:/i.test(url)) return "";
    return url;
  }

  function parseInline(source, references) {
    var tokens = [];
    var input = String(source);
    function stash(html) {
      var marker = "\u0000" + tokens.length + "\u0000";
      tokens.push(html);
      return marker;
    }

    input = input.replace(/(`+)([\s\S]*?)\1(?!`)/g, function (_, ticks, code) {
      return stash("<code>" + escapeHtml(code.replace(/\n/g, " ").replace(/^ (.*) $/, "$1")) + "</code>");
    });
    input = input.replace(/!\[([^\]]*)\]\(\s*(?:<([^>]*)>|([^\s)]*))(?:\s+["']([^"']*)["'])?\s*\)/g, function (_, alt, angleUrl, plainUrl, title) {
      var src = safeUrl(angleUrl || plainUrl || "", true);
      if (!src) return stash(escapeHtml("![" + alt + "](" + (angleUrl || plainUrl || "") + ")"));
      return stash('<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '"' +
        (title ? ' title="' + escapeHtml(title) + '"' : "") + ' loading="lazy">');
    });
    input = input.replace(/\[([^\]]+)\]\(\s*(?:<([^>]*)>|([^\s)]*))(?:\s+["']([^"']*)["'])?\s*\)/g, function (_, label, angleUrl, plainUrl, title) {
      var href = safeUrl(angleUrl || plainUrl || "", false);
      if (!href) return escapeHtml("[" + label + "](" + (angleUrl || plainUrl || "") + ")");
      return stash('<a href="' + escapeHtml(href) + '"' +
        (title ? ' title="' + escapeHtml(title) + '"' : "") + '>' + parseInline(label, references) + "</a>");
    });
    input = input.replace(/!\[([^\]]*)\]\[([^\]]*)\]/g, function (whole, alt, label) {
      var ref = references[(label || alt).trim().toLowerCase()];
      if (!ref) return whole;
      var src = safeUrl(ref.href, true);
      return src ? stash('<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '"' +
        (ref.title ? ' title="' + escapeHtml(ref.title) + '"' : "") + ' loading="lazy">') : stash(escapeHtml(whole));
    });
    input = input.replace(/\[([^\]]+)\]\[([^\]]*)\]/g, function (whole, label, reference) {
      var ref = references[(reference || label).trim().toLowerCase()];
      if (!ref) return whole;
      var href = safeUrl(ref.href, false);
      return href ? stash('<a href="' + escapeHtml(href) + '"' +
        (ref.title ? ' title="' + escapeHtml(ref.title) + '"' : "") + '>' + parseInline(label, references) + "</a>") : escapeHtml(whole);
    });
    input = input.replace(/<((?:https?:\/\/|mailto:)[^ >]+)>/gi, function (_, href) {
      var safe = safeUrl(href, false);
      return safe ? stash('<a href="' + escapeHtml(safe) + '">' + escapeHtml(href) + "</a>") : escapeHtml(href);
    });
    input = input.replace(/<([A-Za-z][A-Za-z0-9-]*\b(?:\s+[^<>]*?)?\/?)>|<\/[A-Za-z][A-Za-z0-9-]*\s*>|<!--[\s\S]*?-->/g, function (html) {
      return typeof DOMParser === "undefined" ? escapeHtml(html) : stash(html);
    });

    input = input.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, "$1");
    input = escapeHtml(input);
    input = input.replace(/(https?:\/\/[^\s<]+)/g, function (url) {
      var suffix = "";
      while (/[).,!?:;]$/.test(url)) {
        suffix = url.slice(-1) + suffix;
        url = url.slice(0, -1);
      }
      var safe = safeUrl(url, false);
      return safe ? '<a href="' + escapeHtml(safe) + '">' + url + "</a>" + suffix : url + suffix;
    });
    input = input.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, "<strong>$1$2</strong>");
    input = input.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    input = input.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)|(^|[^_])_([^_\n]+)_(?!_)/g, function (_, beforeStar, star, beforeUnderscore, underscore) {
      if (star !== undefined) return beforeStar + "<em>" + star + "</em>";
      return beforeUnderscore + "<em>" + underscore + "</em>";
    });
    input = input.replace(/(^|[^~])~([^~\n]+)~(?!~)/g, "$1<del>$2</del>");
    input = input.replace(/ {2}\n/g, "<br>\n").replace(/\n/g, " ");
    return input.replace(/\u0000(\d+)\u0000/g, function (_, index) {
      return tokens[Number(index)];
    });
  }

  function splitTableRow(row) {
    var value = row.trim().replace(/^\|/, "").replace(/\|$/, "");
    var cells = [];
    var cell = "";
    var escaped = false;
    for (var i = 0; i < value.length; i += 1) {
      var character = value[i];
      if (character === "|" && !escaped) {
        cells.push(cell.trim());
        cell = "";
      } else {
        cell += character;
      }
      escaped = character === "\\" && !escaped;
      if (character !== "\\") escaped = false;
    }
    cells.push(cell.trim());
    return cells;
  }

  function isTableDivider(line) {
    return /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line) ||
      /^\s*\|?\s*:?-{3,}:?\s*\|?\s*$/.test(line);
  }

  function parseList(lines, start, references) {
    var first = lines[start].match(/^(\s{0,3})([*+-]|\d+[.)])\s+(.*)$/);
    var indent = first[1].length;
    var ordered = /^\d/.test(first[2]);
    var tag = ordered ? "ol" : "ul";
    var startNumber = ordered ? parseInt(first[2], 10) : 1;
    var items = [];
    var index = start;

    while (index < lines.length) {
      var match = lines[index].match(/^(\s{0,3})([*+-]|\d+[.)])\s+(.*)$/);
      if (!match || match[1].length !== indent || /^\d/.test(match[2]) !== ordered) break;
      var markerIndent = match[1].length + match[2].length + 1;
      var itemLines = [match[3]];
      index += 1;
      var sawBlank = false;
      while (index < lines.length) {
        var next = lines[index];
        var nextItem = next.match(/^(\s{0,3})([*+-]|\d+[.)])\s+(.*)$/);
        if (nextItem && nextItem[1].length === indent) break;
        if (/^\s*$/.test(next)) {
          if (index + 1 >= lines.length || !/^\s+/.test(lines[index + 1]) &&
              !/^(\s{0,3})([*+-]|\d+[.)])\s+/.test(lines[index + 1])) break;
          sawBlank = true;
          itemLines.push("");
          index += 1;
          continue;
        }
        var leading = (next.match(/^\s*/) || [""])[0].length;
        if (leading <= indent) break;
        itemLines.push(next.slice(Math.min(markerIndent, leading)));
        index += 1;
      }
      var task = itemLines[0].match(/^\[([ xX])\]\s+(.*)$/);
      if (task) itemLines[0] = task[2];
      var body = parseBlocks(itemLines, references);
      var taskClass = task ? ' class="task-list-item"' : "";
      var checkbox = task ? '<input type="checkbox" disabled' + (task[1].toLowerCase() === "x" ? " checked" : "") + "> " : "";
      items.push("<li" + taskClass + ">" + checkbox + body + "</li>");
      if (sawBlank && index < lines.length && /^\s*$/.test(lines[index])) index += 1;
    }
    return { html: "<" + tag + (ordered && startNumber !== 1 ? ' start="' + startNumber + '"' : "") + ">" + items.join("") + "</" + tag + ">", next: index };
  }

  function parseBlocks(lines, references) {
    var output = [];
    var index = 0;
    while (index < lines.length) {
      var line = lines[index];
      if (/^\s*$/.test(line)) {
        index += 1;
        continue;
      }

      var fence = line.match(/^\s{0,3}(`{3,}|~{3,})\s*([^`]*)$/);
      if (fence) {
        var codeLines = [];
        var closing = new RegExp("^\\s{0,3}" + fence[1][0] + "{" + fence[1].length + ",}\\s*$");
        index += 1;
        while (index < lines.length && !closing.test(lines[index])) codeLines.push(lines[index++]);
        if (index < lines.length) index += 1;
        var language = fence[2].trim().split(/\s+/)[0];
        output.push("<pre><code" + (language ? ' class="language-' + escapeHtml(language) + '"' : "") + ">" +
          escapeHtml(codeLines.join("\n")) + "</code></pre>");
        continue;
      }

      var heading = line.match(/^\s{0,3}(#{1,6})(?:\s+|$)(.*?)\s*#*\s*$/);
      if (heading) {
        var level = heading[1].length;
        output.push("<h" + level + ">" + parseInline(heading[2], references) + "</h" + level + ">");
        index += 1;
        continue;
      }

      if (index + 1 < lines.length && /^\s{0,3}(?:=+|-+)\s*$/.test(lines[index + 1]) && line.trim()) {
        var setextLevel = lines[index + 1].trim()[0] === "=" ? 1 : 2;
        output.push("<h" + setextLevel + ">" + parseInline(line.trim(), references) + "</h" + setextLevel + ">");
        index += 2;
        continue;
      }

      if (/^\s{0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(line)) {
        output.push("<hr>");
        index += 1;
        continue;
      }

      if (/^\s{0,3}>/.test(line)) {
        var quote = [];
        while (index < lines.length && /^\s{0,3}>/.test(lines[index])) {
          quote.push(lines[index].replace(/^\s{0,3}> ?/, ""));
          index += 1;
        }
        output.push("<blockquote>" + parseBlocks(quote, references) + "</blockquote>");
        continue;
      }

      if (/^\s{0,3}<[A-Za-z!/]/.test(line)) {
        var htmlLines = [];
        while (index < lines.length && !/^\s*$/.test(lines[index])) htmlLines.push(lines[index++]);
        var htmlBlock = htmlLines.join("\n");
        output.push(typeof DOMParser === "undefined" ? escapeHtml(htmlBlock) : htmlBlock);
        continue;
      }

      if (index + 1 < lines.length && line.indexOf("|") !== -1 && isTableDivider(lines[index + 1])) {
        var headers = splitTableRow(line);
        var dividers = splitTableRow(lines[index + 1]);
        var alignments = dividers.map(function (cell) {
          return cell.startsWith(":") && cell.endsWith(":") ? "center" :
            cell.startsWith(":") ? "left" : cell.endsWith(":") ? "right" : "";
        });
        var table = ["<div class=\"table-scroll\"><table><thead><tr>"];
        headers.forEach(function (cell, cellIndex) {
          var alignment = alignments[cellIndex] ? ' class="align-' + alignments[cellIndex] + '"' : "";
          table.push("<th" + alignment + ">" + parseInline(cell, references) + "</th>");
        });
        table.push("</tr></thead><tbody>");
        index += 2;
        while (index < lines.length && lines[index].trim() && lines[index].indexOf("|") !== -1) {
          var cells = splitTableRow(lines[index]);
          table.push("<tr>");
          headers.forEach(function (_, cellIndex) {
            var alignment = alignments[cellIndex] ? ' class="align-' + alignments[cellIndex] + '"' : "";
            table.push("<td" + alignment + ">" + parseInline(cells[cellIndex] || "", references) + "</td>");
          });
          table.push("</tr>");
          index += 1;
        }
        table.push("</tbody></table></div>");
        output.push(table.join(""));
        continue;
      }

      if (/^(?: {4}|\t)/.test(line)) {
        var indentedCode = [];
        while (index < lines.length && (/^(?: {4}|\t)/.test(lines[index]) || /^\s*$/.test(lines[index]))) {
          indentedCode.push(lines[index].replace(/^(?: {4}|\t)/, ""));
          index += 1;
        }
        while (indentedCode.length && !indentedCode[indentedCode.length - 1]) indentedCode.pop();
        output.push("<pre><code>" + escapeHtml(indentedCode.join("\n")) + "</code></pre>");
        continue;
      }

      if (/^\s{0,3}(?:[*+-]|\d+[.)])\s+/.test(line)) {
        var list = parseList(lines, index, references);
        output.push(list.html);
        index = list.next;
        continue;
      }

      var paragraph = [line.trim()];
      index += 1;
      while (index < lines.length && !/^\s*$/.test(lines[index]) &&
          !/^\s{0,3}(?:#{1,6}\s|>|```|~~~|(?:[*+-]|\d+[.)])\s+)/.test(lines[index]) &&
          !/^\s{0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(lines[index])) {
        if (index + 1 < lines.length && isTableDivider(lines[index + 1]) && lines[index].indexOf("|") !== -1) break;
        paragraph.push(lines[index].trim());
        index += 1;
      }
      output.push("<p>" + parseInline(paragraph.join("\n"), references) + "</p>");
    }
    return output.join("\n");
  }

  function sanitize(html) {
    if (typeof DOMParser === "undefined") return html;
    var documentNode = new DOMParser().parseFromString("<div>" + html + "</div>", "text/html");
    var rootNode = documentNode.body.firstElementChild;
    function clean(node) {
      Array.from(node.children).forEach(function (child) {
        var tag = child.tagName.toLowerCase();
        if (!allowedTags.has(tag) && !blockedTags.has(tag)) {
          clean(child);
          child.replaceWith.apply(child, Array.from(child.childNodes));
          return;
        }
        if (blockedTags.has(tag)) {
          child.remove();
          return;
        }
        Array.from(child.attributes).forEach(function (attribute) {
          var name = attribute.name.toLowerCase();
          if (!allowedAttributes.has(name) || name.indexOf("on") === 0 || name === "style") {
            child.removeAttribute(attribute.name);
          }
        });
        if (child.hasAttribute("href")) {
          var href = safeUrl(child.getAttribute("href"), false);
          if (href) {
            child.setAttribute("href", href);
            if (/^https?:/i.test(href)) child.setAttribute("rel", "noopener noreferrer");
          } else child.removeAttribute("href");
        }
        if (child.hasAttribute("src")) {
          var src = safeUrl(child.getAttribute("src"), true);
          if (src) child.setAttribute("src", src);
          else child.removeAttribute("src");
        }
        if (tag === "input") {
          child.setAttribute("disabled", "");
          child.setAttribute("type", "checkbox");
        }
        clean(child);
      });
    }
    clean(rootNode);
    return rootNode.innerHTML;
  }

  function render(markdown) {
    var lines = String(markdown).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
    var references = Object.create(null);
    lines = lines.filter(function (line) {
      var definition = line.match(/^\s{0,3}\[([^\]]+)\]:\s*(?:<([^>]+)>|(\S+))(?:\s+["'(]([^"')]+)["')])?\s*$/);
      if (!definition) return true;
      references[definition[1].trim().toLowerCase()] = {
        href: definition[2] || definition[3],
        title: definition[4] || ""
      };
      return false;
    });
    return sanitize(parseBlocks(lines, references));
  }

  root.MarkdownRules = Object.freeze({ render: render });
}(typeof window !== "undefined" ? window : globalThis));
