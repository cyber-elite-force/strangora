const socket = io();
const $ = (id) => document.getElementById(id);
let matched = false;
function addNotice(text){const el=document.createElement("div");el.className="notice";el.textContent=text;$("messages").appendChild(el);$("messages").scrollTop=$("messages").scrollHeight;}
function addMessage(text,mine){const el=document.createElement("div");el.className="bubble"+(mine?" mine":"");el.textContent=text;$("messages").appendChild(el);$("messages").scrollTop=$("messages").scrollHeight;}
function find(){matched=false;$("status").textContent="Finding a stranger…";$("hint").textContent="Connecting you anonymously";$("messages").innerHTML="";addNotice("Looking for someone to chat with…");socket.emit("find-stranger",$("country").value);}
$("start").onclick=()=>{$("home").classList.add("hidden");$("chat").classList.remove("hidden");find();};
$("next").onclick=()=>{matched=false;$("status").textContent="Finding a stranger…";$("hint").textContent="Connecting you anonymously";$("messages").innerHTML="";addNotice("Finding your next stranger…");socket.emit("next",$("country").value);};
function send(){const value=$("message").value.trim();if(!value||!matched)return;addMessage(value,true);socket.emit("message",value);$("message").value="";}
$("send").onclick=send;$("message").addEventListener("keydown",e=>{if(e.key==="Enter")send();});
socket.on("searching",()=>{$("status").textContent="Searching for a stranger…";$("hint").textContent="Please wait for a match";});
socket.on("matched",()=>{matched=true;$("status").textContent="You are chatting with a stranger";$("hint").textContent="You are both anonymous";$("messages").innerHTML="";addNotice("You are now chatting with a stranger. Say hi!");});
socket.on("message",data=>addMessage(data.text,false));
socket.on("partner-left",reason=>{matched=false;addNotice(reason+" Tap Next to meet someone else.");$("status").textContent="Stranger disconnected";$("hint").textContent="You can find another person";});
$("report").onclick=()=>{if(confirm("Report this stranger?"))socket.emit("report","User report");};
socket.on("report-received",()=>alert("Report submitted. Thank you."));
