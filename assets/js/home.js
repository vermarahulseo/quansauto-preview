
(function () {
  "use strict";

  var SYMPTOMS = {
    cel: {
      title: "Check Engine Light & Diagnostics",
      href: "/quansauto-preview/services/engine-diagnostics/",
      tip: "A solid light means book soon. A flashing light means an active misfire, so ease off, pull over safely and call us."
    },
    brakes: {
      title: "Brake Repair",
      href: "/quansauto-preview/services/brakes/",
      tip: "Squealing is often a wear indicator. If they grind, or the pedal is soft or sinks, do not drive it. Call us first."
    },
    flat: {
      title: "Tire Repair, Swaps & Balancing",
      href: "/quansauto-preview/services/tires/",
      tip: "Most tread punctures can be repaired properly. Sidewall damage means a replacement."
    },
    start: {
      title: "Battery, Starting & Electrical",
      href: "/quansauto-preview/services/battery-electrical/",
      tip: "Usually the battery, starter or charging system. Cold weather makes it worse."
    },
    pull: {
      title: "Suspension & Steering",
      href: "/quansauto-preview/services/suspension-steering/",
      tip: "Worn suspension or steering parts, or a balance or alignment issue. We find out which."
    },
    heat: {
      title: "Heating, A/C & Cooling System",
      href: "/quansauto-preview/services/heating-cooling/",
      tip: "Often a thermostat, low coolant or a blend door. If the temperature gauge climbs, pull over safely and shut the engine off."
    },
    stall: {
      title: "Fuel Pump & Fuel System",
      href: "/quansauto-preview/services/fuel-system/",
      tip: "It could be fuel delivery, ignition or a sensor. A pressure test tells us."
    },
    due: {
      title: "Oil Changes & Maintenance",
      href: "/quansauto-preview/services/oil-change-maintenance/",
      tip: "We also take a look underneath while it is on the hoist."
    },
    buy: {
      title: "Detailed & Pre-Purchase Inspections",
      href: "/quansauto-preview/services/vehicle-inspections/",
      tip: "Get an independent inspection before you hand over any money."
    }
  };

  var stage = document.getElementById("q-stage");
  var ansTitle = document.getElementById("q-ans-title");
  var ansTip = document.getElementById("q-ans-tip");
  var ansBook = document.getElementById("q-ans-book");
  var ansAbout = document.getElementById("q-ans-about");
  var symButtons = document.querySelectorAll(".q-sym-btn");
  var parts = document.querySelectorAll(".q-part");
  var currentKey = "brakes";

  function liftUp() {
    if (stage && !stage.classList.contains("q-is-up")) {
      stage.classList.add("q-is-up");
    }
  }

  function selectSymptom(key) {
    var data = SYMPTOMS[key];
    if (!data) return;
    currentKey = key;

    for (var i = 0; i < symButtons.length; i++) {
      var active = symButtons[i].getAttribute("data-sym") === key;
      symButtons[i].setAttribute("aria-pressed", active ? "true" : "false");
    }

    for (var j = 0; j < parts.length; j++) {
      var isMatch = parts[j].getAttribute("data-part") === key;
      parts[j].classList.toggle("q-part-active", isMatch);
    }

    if (ansTitle) ansTitle.textContent = data.title;
    if (ansTip) ansTip.textContent = data.tip;
    if (ansAbout) ansAbout.setAttribute("href", data.href);

    liftUp();
  }

  for (var i = 0; i < symButtons.length; i++) {
    symButtons[i].addEventListener("click", function () {
      selectSymptom(this.getAttribute("data-sym"));
    });
  }

  if (ansBook) {
    ansBook.addEventListener("click", function () {
      try {
        sessionStorage.setItem("qa_service", SYMPTOMS[currentKey].title);
      } catch (e) {}
    });
  }

  if (stage && "IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (entries[k].isIntersecting) {
          liftUp();
          observer.disconnect();
          break;
        }
      }
    }, { threshold: 0.55 });
    observer.observe(stage);
  }

  var HOURS = {
    0: { open: 540, close: 1080, openText: "9 AM", closeText: "6 PM", name: "Sunday" },
    1: { open: 450, close: 1260, openText: "7:30 AM", closeText: "9 PM", name: "Monday" },
    2: { open: 450, close: 1260, openText: "7:30 AM", closeText: "9 PM", name: "Tuesday" },
    3: { open: 450, close: 1260, openText: "7:30 AM", closeText: "9 PM", name: "Wednesday" },
    4: { open: 450, close: 1260, openText: "7:30 AM", closeText: "9 PM", name: "Thursday" },
    5: { open: 450, close: 1260, openText: "7:30 AM", closeText: "9 PM", name: "Friday" },
    6: { open: 540, close: 1260, openText: "9 AM", closeText: "9 PM", name: "Saturday" }
  };

  var DAY_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  var statusDot = null;
  var statusText = null;
  var hourRows = document.querySelectorAll(".q-hour-row");

  function getReginaTime() {
    var formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Regina",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    });
    var list = formatter.formatToParts(new Date());
    var weekday = "";
    var hour = 0;
    var minute = 0;
    for (var idx = 0; idx < list.length; idx++) {
      if (list[idx].type === "weekday") weekday = list[idx].value;
      if (list[idx].type === "hour") hour = parseInt(list[idx].value, 10) % 24;
      if (list[idx].type === "minute") minute = parseInt(list[idx].value, 10);
    }
    var day = DAY_MAP[weekday];
    if (typeof day !== "number") return null;
    return { day: day, mins: hour * 60 + minute };
  }

  function updateClock() {
    var now = null;
    try {
      now = getReginaTime();
    } catch (e) {
      return;
    }
    if (!now) return;

    var today = HOURS[now.day];
    var isOpen = now.mins >= today.open && now.mins < today.close;

    if (statusDot) {
      statusDot.classList.toggle("q-is-open", isOpen);
    }
    if (statusText) {
      if (isOpen) {
        statusText.textContent = "Open now until " + today.closeText;
      } else if (now.mins < today.open) {
        statusText.textContent = "Closed now, opens at " + today.openText + " today";
      } else {
        var next = HOURS[(now.day + 1) % 7];
        statusText.textContent = "Closed now, opens " + next.openText + " " + next.name;
      }
    }

    var inScale = now.mins >= 360 && now.mins <= 1320;
    var pct = ((now.mins - 360) / 960 * 100).toFixed(3) + "%";

    for (var r = 0; r < hourRows.length; r++) {
      var row = hourRows[r];
      var isToday = parseInt(row.getAttribute("data-day"), 10) === now.day;
      row.classList.toggle("q-is-today", isToday);
      var marker = row.querySelector("[data-now]");
      if (marker) {
        if (isToday && inScale) {
          marker.style.left = pct;
          marker.hidden = false;
        } else {
          marker.hidden = true;
        }
      }
    }
  }

  updateClock();
  setInterval(updateClock, 60000);
})();
