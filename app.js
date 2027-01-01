
const socket = io();
const $ = id => document.getElementById(id);

let matched = false;

function addNotice(text) {
  const el = document.createElement("div");
  el.className = "notice";
  el.textContent = text;
  $("messages").appendChild(el);
  $("messages").scrollTop = $("messages").scrollHeight;
}

function addMessage(text, mine, id = null) {
  const el = document.createElement("div");
  el.className = "bubble" + (mine ? " mine" : "");
  el.dataset.messageId = id || "";
  
  const content = document.createElement("span");
  content.className = "message-text";
  content.textContent = text;
  el.appendChild(content);

  if (mine) {
    const actions = document.createElement("div");
    actions.className = "message-actions";

    const edit = document.createElement("button");
    edit.textContent = "Edit";
    edit.onclick = () => {
      const updated = prompt("Edit your message:", content.textContent);
      if (updated && updated.trim() && id) {
        socket.emit("edit-message", {
          id,
          text: updated.trim()
        });
      }
    };

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.onclick = () => {
      if (id && confirm("Delete this message?")) {
        socket.emit("delete-message", id);
      }
    };

    actions.append(edit, del);
    el.appendChild(actions);
  }

  $("messages").appendChild(el);
  $("messages").scrollTop = $("messages").scrollHeight;
  return el;
}

function find() {
  matched = false;
  $("status").textContent = "Finding a stranger…";
  $("hint").textContent = "Connecting you anonymously";
  $("messages").innerHTML = "";
  addNotice("Looking for someone to chat with…");
  socket.emit("find-stranger", $("country").value);
}

$("start").onclick = () => {
  $("home").classList.add("hidden");
  $("chat").classList.remove("hidden");
  find();
};

$("next").onclick = () => {
  matched = false;
  $("status").textContent = "Finding a stranger…";
  $("hint").textContent = "Connecting you anonymously";
  $("messages").innerHTML = "";
  addNotice("Finding your next stranger…");
  socket.emit("next", $("country").value);
};

function send() {
  const value = $("message").value.trim();
  if (!value || !matched) return;

  addMessage(value, true);
  socket.emit("message", value);
  $("message").value = "";
}

$("send").onclick = send;

$("message").addEventListener("keydown", e => {
  if (e.key === "Enter") send();
});

socket.on("searching", () => {
  matched = false;
  $("status").textContent = "Searching for a stranger…";
  $("hint").textContent = "Please wait for a match";
});

socket.on("matched", () => {
  matched = true;
  $("status").textContent = "You are chatting with a stranger";
  $("hint").textContent = "You are both anonymous";
  $("messages").innerHTML = "";
  addNotice("You are now chatting with a stranger. Say hi!");
});

socket.on("message-sent", data => {
  const pending = [...$("messages").querySelectorAll(".bubble.mine")]
    .find(el => !el.dataset.messageId);

  if (pending) {
    pending.dataset.messageId = data.id;
    const edit = pending.querySelector(".message-actions button");
    const del = pending.querySelectorAll(".message-actions button")[1];

    edit.onclick = () => {
      const content = pending.querySelector(".message-text");
      const updated = prompt("Edit your message:", content.textContent);
      if (updated && updated.trim()) {
        socket.emit("edit-message", { id: data.id, text: updated.trim() });
      }
    };

    del.onclick = () => {
      if (confirm("Delete this message?")) {
        socket.emit("delete-message", data.id);
      }
    };
  }
});

socket.on("message", data => {
  addMessage(data.text, false, data.id);
});

socket.on("message-edited", data => {
  const el = [...$("messages").querySelectorAll(".bubble")]
    .find(item => item.dataset.messageId === data.id);

  if (el) {
    el.querySelector(".message-text").textContent = data.text;
  }
});

socket.on("message-deleted", id => {
  const el = [...$("messages").querySelectorAll(".bubble")]
    .find(item => item.dataset.messageId === id);
  if (el) el.remove();
});

socket.on("partner-left", reason => {
  matched = false;
  addNotice(reason + " Tap Next to meet someone else.");
  $("status").textContent = "Stranger disconnected";
  $("hint").textContent = "You can find another person";
});

$("report").onclick = () => {
  if (matched && confirm("Report this stranger?")) {
    socket.emit("report", "User report");
  }
};

$("block").onclick = () => {
  if (matched && confirm("Block this stranger and end the chat?")) {
    socket.emit("block");
  }
};

socket.on("blocked", () => {
  matched = false;
  addNotice("This stranger has been blocked.");
  $("status").textContent = "User blocked";
  $("hint").textContent = "Tap Next to find someone else";
});

socket.on("report-received", () => {
  alert("Report submitted. Thank you.");
});

socket.on("online-count", count => {
  $("onlineCount").textContent = count;
});
