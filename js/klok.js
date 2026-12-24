'use strict';
/* Klok voor samen spelen (worker): een tabblad dat niet in beeld is krijgt van de browser bijna geen tijd meer, een worker wel.
   Zo loopt het spel van de gastheer voor zijn vrienden door. Wordt alleen gestart als er iemand meespeelt (zie 15b). */
setInterval(() => postMessage(0), 200);
