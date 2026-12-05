# Builds the app's index.html from the claude.ai game file (../squish-sprint.html), so both stay the same game.
# Run from this folder:  perl build.pl
use strict; local $/; open my $f,'<:raw','../squish-sprint.html' or die "game file not found"; my $g=<$f>; close $f;
my $n=0; sub rep { my ($a,$b)=@_; my $c=0; my $i; while(($i=index($g,$a))>=0){ substr($g,$i,length($a))=$b; $c++; } die "missing: $a" unless $c; $n+=$c; }
rep(q{<meta name="claude:viewport-fit-sides" content="cover">}, '');
rep(q{Solo vs bots. Open this page on claude.ai to race other people.}, q{Solo vs bots. Reload the page to try online play.});
rep(q{Translation uses Claude, which this view can’t reach. Open the game on claude.ai while signed in.}, q{Translation is only available in the claude.ai version of the game.});
rep(q{Owner skin, only for the page owner}, q{Owner skin, only for the game’s owner});
rep(q{Brother skin, given by the page owner}, q{Brother skin, given by the game’s owner});
rep(q{Sister skin, given by the page owner}, q{Sister skin, given by the game’s owner});
my $ver=time;
my $head = <<'H';
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="theme-color" content="#ff5d8f">
<meta name="description" content="Race jelly blobs against friends and bots.">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}[hidden]{display:none!important}img{max-width:100%}</style>
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js"></script>
<script src="firebase-config.js"></script>
<script src="net.js"></script>
</head>
<body>
H
my $tail = <<'T';
<script>if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});</script>
</body>
</html>
T
$head=~s{src="(firebase-config|net)\.js"}{src="$1.js?v=$ver"}g;
$head=~s{</head>}{<script>window.SS_BUILD="$ver";</script>\n</head>};
open my $o,'>:raw','index.html' or die; print $o $head.$g.$tail; close $o;
print "built index.html ($n text changes)\n";
