// Runs before first paint, so a returning visitor never sees another design flash by.
// Pick one with ?design=1..10. The choice is kept in this browser.
export const designScript = `(function(){var k="games:design",ok=/^([1-9]|10)$/,d=new URLSearchParams(location.search).get("design")||"";try{if(ok.test(d))localStorage.setItem(k,d);else d=localStorage.getItem(k)||""}catch(e){}document.documentElement.dataset.design=ok.test(d)?d:"1"})()`;
