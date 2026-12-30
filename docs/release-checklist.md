# Production web release checklist

Applies to each merge or hotfix delivering changes to `master`. The [OpenSpec release requirements](../openspec/specs/production-release/spec.md) are the authoritative policy. `develop` is for development/debug builds; merging or synchronizing version metadata there does not publish a release.

1. **Scope:** Review the current production SHA and the PR diff. Use the intended promotion PR or a narrowly scoped hotfix from master; never carry unfinished develop features by accident.
2. **Version:** Read the current web package version, changelog, remote tags and GitHub Releases. Choose the next unused version by SemVer (hotfixes are normally patch increments), update `package.json`, and add the matching dated entry to `CHANGELOG.md`. Regenerate the lockfile when its inputs change, and verify a frozen-lockfile install. Keep Android/mobile and Windows versions independent.
3. **Verify:** Run the applicable OpenSpec, regression, browser, build and security checks. Review scan findings and any unresolved limitations. Require all protected-branch checks and the intended PR approval.
4. **Merge and confirm:** Merge through the protected PR, identify the exact new master SHA and wait for the matching Vercel production deployment. Exercise the live production entry point. If deployment is unhealthy, stop and resolve it before tagging.
5. **Tag and release:** Confirm that `v<version>` is unused (or already points to the exact verified commit when retrying). Create an annotated tag at that verified SHA, push only that tag, and publish the matching GitHub Release with the changelog entry as notes. For example, substitute the verified version/SHA and a notes file prepared from the changelog:
   ```sh
   git tag -a vVERSION VERIFIED_MASTER_SHA -m "Transferio vVERSION"
   git push origin refs/tags/vVERSION
   gh release create vVERSION --verify-tag --title "Transferio vVERSION" --notes-file RELEASE_NOTES.md
   ```
   Use the authorized repository. Do not attach or publish APKs or Windows installers for a web-only release. Check the tag target and published release; if a step failed, retry only that step rather than retagging.
6. **Synchronize and report:** Bring the released web version/changelog back to develop through protected review if necessary, without re-releasing the same version. Record the production PR, deploy, tag/release and verification links plus any limitations.
