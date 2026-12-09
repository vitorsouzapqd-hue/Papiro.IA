(function () {
  "use strict";

  window.mhCreatePapiragramFeed = function (pools, history, progress) {
    var total = progress.total;
    var extras = progress.extras;
    var last = progress.last;
    var lastQuestion = progress.lastQuestion;
    var questions = Array.from(new Map(pools.questions.map(function (item) {
      return [item.reviewId, item];
    })).values());
    var accessoryPools = [pools.tweets, pools.polls, pools.carousels, pools.photos]
      .filter(function (pool) { return pool.length; });
    var lastByPool = new Map();
    var scheduled = new Map();
    var queue = [];

    function refillQuestions() {
      queue = questions.map(function (item) {
        var entry = history[item.reviewId];
        var order = scheduled.get(item.reviewId);
        return {
          item: item,
          rank: order !== undefined ? 2 : (entry && entry[1] ? 1 : 0),
          seen: order !== undefined ? order : (entry ? entry[0] : 0),
          tie: Math.random()
        };
      }).sort(function (a, b) {
        return b.rank - a.rank || b.seen - a.seen || b.tie - a.tie;
      }).map(function (entry) { return entry.item; });
    }

    function nextQuestion() {
      if (!queue.length) refillQuestions();
      var item = queue.pop();
      if (queue.length && lastQuestion && item.reviewId === lastQuestion.reviewId) {
        var alternative = queue.pop();
        queue.push(item);
        item = alternative;
      }
      scheduled.set(item.reviewId, total);
      return item;
    }

    function nextAccessory() {
      var pool = accessoryPools[Math.floor(Math.random() * accessoryPools.length)];
      var previous = lastByPool.get(pool);
      var exclude = previous !== undefined && pool.length > 1;
      var index = Math.floor(Math.random() * (pool.length - Number(exclude)));
      if (exclude && index >= previous) index += 1;
      if (pool.length > 1 && last && pool[index] === last) index = (index + 1) % pool.length;
      lastByPool.set(pool, index);
      return pool[index];
    }

    return {
      next: function () {
        if (!questions.length) return null;
        var accessoryDue = total + 1 - 4 * (extras + 1);
        // Cada acessório precisa caber na cota de um a cada quatro cards exibidos.
        var canPickAccessory = accessoryPools.length && accessoryDue >= 0 && last && last.kind === "question";
        if (canPickAccessory && (accessoryDue >= 2 || Math.random() < 0.55)) {
          last = nextAccessory();
          extras += 1;
        } else {
          lastQuestion = nextQuestion();
          last = lastQuestion;
        }
        total += 1;
        return last;
      }
    };
  };
})();
