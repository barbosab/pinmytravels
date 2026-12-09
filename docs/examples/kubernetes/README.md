# Kubernetes example

A starting point, not a finished deployment. It assumes you already have:

- a Postgres database and its connection string,
- an ingress controller and a way to get TLS certificates,
- a Secret named `pinmytravels` with the keys `DATABASE_URL`,
  `SESSION_SECRET` and `OIDC_CLIENT_SECRET`, created however you manage
  secrets (never commit it):

  ```bash
  kubectl create secret generic pinmytravels \
    --from-literal=DATABASE_URL='postgres://...' \
    --from-literal=SESSION_SECRET="$(openssl rand -hex 32)" \
    --from-literal=OIDC_CLIENT_SECRET='...'
  ```

| File | What it does |
| --- | --- |
| [deployment.yaml](deployment.yaml) | The app, its settings and health checks |
| [service.yaml](service.yaml) | ClusterIP Service on port 80 |
| [ingress.yaml](ingress.yaml) | Ingress for your host; set your TLS settings |
| [migrate-job.yaml](migrate-job.yaml) | Applies database migrations; run it before each upgrade |

Replace `travels.example.com`, `id.example.com` and the image tag, then:

```bash
kubectl apply -f migrate-job.yaml
kubectl wait --for=condition=complete job/pinmytravels-migrate-1-0-0
kubectl apply -f deployment.yaml -f service.yaml -f ingress.yaml
```

With Argo CD or Flux, a pre-sync hook (or a Job named per release, as here)
fits the migrate step.
