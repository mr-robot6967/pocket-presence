# Google's text reader finds these by name, so the shrinker thinks nobody uses them.
-keep class * implements com.google.firebase.components.ComponentRegistrar { void <init>(); }
