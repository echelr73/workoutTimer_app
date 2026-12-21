import { Component, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { UserDataService } from 'src/app/services/user-data.service';

@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss'],
  standalone: false,
})
export class Tab2Page implements OnDestroy {
  public showStructures = false;
  /** null = la primera estructura del usuario. */
  public structureId: string | null = null;
  public isRunningTimer = false;


  private userSubscription: Subscription;

  constructor(private userData: UserDataService) {
    // Al cambiar de usuario se vuelve al temporizador con su primera estructura.
    this.userSubscription = this.userData.user$.subscribe(() => {
      this.showStructures = false;
      this.structureId = null;
    });
  }

  ngOnDestroy() {
    this.userSubscription.unsubscribe();
  }

  viewStructures() {
    this.showStructures = !this.showStructures;
  }

  onItemSelected(id: string) {
    this.showStructures = false;
    this.structureId = id;
  }

  onRunningTimer(isRunning: boolean) { 
    this.isRunningTimer = isRunning;
  }

}
