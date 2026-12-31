# Open a Shell in a Pod (/docs/infrastructure/getting-started/k8s-basics/day-to-day/ssh)

Normally you shouldn't SSH into a pod to execute repetitive commands; instead, configure them in your application's Dockerfile.
To connect to a pod's terminal, first [SSH into the node](/docs/infrastructure/getting-started/setup#cloudflare-warp--ssh), then run `kubectl exec`:

```sh
kubectl exec -n <namespace> -it deploy/<deployment-name> -- /bin/sh
```

This opens a shell inside a pod of that deployment (use `/bin/bash` if the image has it).
Note that `screen` is not installed by default, but you can use `nohup`.

<Callout type="caution">

Anything you change inside a pod is lost when the pod restarts, and Flux reverts changes made with `kubectl edit`. Make persistent changes in the [polinetwork-cd](https://github.com/polinetworkorg/polinetwork-cd) repository.

</Callout>
